"""Builds 7 cozy-miniature articulated characters in Blender 4.0.2 and exports GLB.

Coordinate convention:
  Blender: Z-up, character faces -Y.
  glTF export (export_yup=True): Y-up, character faces +Z.
  All joint empties are preserved as named hierarchy nodes:
    J_root -> J_hips -> J_chest -> J_neck -> J_head
                     -> J_thigh_L/R -> J_knee_L/R
                     -> J_shoulder_L/R -> J_elbow_L/R

Run:
  blender --background --python tools/blender/build_characters.py
"""
import bpy
import bmesh
import math
import os
from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT_DIR = os.path.join(ROOT, 'public', 'assets', 'models', 'chars')
os.makedirs(OUT_DIR, exist_ok=True)


def srgb(hex_val):
    c = [((hex_val >> s) & 255) / 255.0 for s in (16, 8, 0)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


_mats = {}
_attachments = []


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    _attachments.clear()
    return bpy.context.scene


def make_mat(name, hex_val, rough=0.68, metal=0.0):
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*srgb(hex_val), 1.0)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    _mats[name] = m
    return m


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def make_empty(name, loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    o.empty_display_size = 0.05
    link(o)
    if parent is not None:
        o.parent = parent
        pw = parent['_wpos']
        o.location = (loc[0] - pw[0], loc[1] - pw[1], loc[2] - pw[2])
    else:
        o.location = loc
    o['_wpos'] = loc
    return o


def mesh_from_bm(name, bm, material, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    me.materials.append(material)
    return link(bpy.data.objects.new(name, me))


def attach_world(obj, parent_empty):
    """Register mesh to be baked into exact joint-local space after modifiers evaluate."""
    _attachments.append((obj, parent_empty))
    return obj


def make_sphere(name, material, r=1.0, seg=(18, 12), loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=r)
    o = mesh_from_bm(name, bm, material, smooth=True)
    o.location = loc
    o.scale = scale
    o.rotation_euler = rot
    return o


def make_cyl(name, material, r1, depth, loc=(0, 0, 0), rot=(0, 0, 0), seg=16, r2=None, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=seg,
        radius1=r1,
        radius2=r1 if r2 is None else r2,
        depth=depth,
    )
    o = mesh_from_bm(name, bm, material, smooth=smooth)
    o.location = loc
    o.rotation_euler = rot
    return o


def make_rbox(name, material, size, loc=(0, 0, 0), bevel=0.015, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    o = mesh_from_bm(name, bm, material, smooth=True)
    o.location = loc
    o.rotation_euler = rot
    if bevel and bevel > 0:
        m = o.modifiers.new('bevel', 'BEVEL')
        m.width = bevel
        m.segments = 2
    return o


def make_loft(name, material, rings, seg=18, cap=True, smooth=True):
    """rings: [(z, rx, ry, cx, cy), ...]"""
    bm = bmesh.new()
    loops = []
    for ring in rings:
        z, rx, ry = ring[0], ring[1], ring[2]
        cx = ring[3] if len(ring) > 3 else 0.0
        cy = ring[4] if len(ring) > 4 else 0.0
        loop = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            loop.append(bm.verts.new((cx + rx * math.cos(a), cy + ry * math.sin(a), z)))
        loops.append(loop)
    for a, b in zip(loops, loops[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if cap:
        bm.faces.new(list(reversed(loops[0])))
        bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_from_bm(name, bm, material, smooth=smooth)


def add_subsurf(obj, levels=1):
    m = obj.modifiers.new('sub', 'SUBSURF')
    m.levels = levels
    m.render_levels = levels
    return obj


def bake_and_attach_all():
    """Bake modifiers + exact world transforms into joint-local vertex coordinates."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    for o in list(bpy.context.scene.objects):
        if o.type != 'MESH':
            continue
        if o.modifiers:
            ev = o.evaluated_get(dg)
            me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
            o.modifiers.clear()
            old = o.data
            o.data = me
            bpy.data.meshes.remove(old)

    bpy.context.view_layer.update()
    for obj, joint in _attachments:
        if obj.name not in bpy.data.objects:
            continue
        # Bake world transform into mesh vertices, then shift by -joint_world_pos
        mw = obj.matrix_world.copy()
        jw = Vector(joint['_wpos'])
        obj.data.transform(Matrix.Translation(-jw) @ mw)
        obj.location = (0.0, 0.0, 0.0)
        obj.rotation_euler = (0.0, 0.0, 0.0)
        obj.scale = (1.0, 1.0, 1.0)
        obj.parent = joint


def join_children_by_parent(parent_empty):
    """Merge mesh children (already in exact joint-local space with identity transforms) into one mesh."""
    meshes = [c for c in list(parent_empty.children) if c.type == 'MESH']
    if len(meshes) <= 1:
        if len(meshes) == 1:
            meshes[0].name = f'Mesh_{parent_empty.name}'
        return
    bpy.ops.object.select_all(action='DESELECT')
    for m in meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.join()
    meshes[0].name = f'Mesh_{parent_empty.name}'


CHARACTERS = {
    'chef': dict(
        height=1.72,
        skin=0xe6bc96,
        hair=0x26201c,
        top=0xf1ede4,
        inner=0xf1ede4,
        pants=0x2c3036,
        shoe=0x222224,
        sole=0x151517,
        apron=0x2f3b35,
        neckerchief=0x9a372a,
        chef_hat=True,
        double_breasted=True,
        hairstyle='short',
        spatula=True,
    ),
    'waiter': dict(
        height=1.68,
        skin=0xedc39e,
        hair=0x3a281d,
        top=0xece4d4,
        inner=0xece4d4,
        pants=0x34363c,
        shoe=0x2b241f,
        sole=0x191614,
        apron=0x6e2e28,
        hairstyle='neat',
        rolled_sleeves=True,
    ),
    'courier': dict(
        height=1.73,
        skin=0xd8a882,
        hair=0x221d1a,
        top=0x3b4d5a,
        inner=0xdcd5c7,
        pants=0x34383f,
        shoe=0xd9d4c7,
        sole=0x2c2c2c,
        cap=0x2f4b3e,
        delivery_bag=0xc67c32,
        hairstyle='short',
    ),
    'customer_a': dict(
        height=1.63,
        skin=0xf0c9a8,
        hair=0x5d3522,
        top=0xb7946e,
        inner=0xefe8da,
        pants=0x363b46,
        shoe=0x5a3b2a,
        sole=0x241c17,
        coat=True,
        scarf=0x9c4638,
        hairstyle='bob',
    ),
    'customer_b': dict(
        height=1.75,
        skin=0xe7be9a,
        hair=0x2a241f,
        top=0x384556,
        inner=0xe8e0d2,
        pants=0x494642,
        shoe=0x422d20,
        sole=0x1e1916,
        blazer=True,
        satchel=0x764c30,
        hairstyle='neat',
    ),
    'customer_c': dict(
        height=1.66,
        skin=0xefc6a3,
        hair=0x2c211b,
        top=0x5f7461,
        inner=0xeae5db,
        pants=0x3d4959,
        shoe=0xe6e1d7,
        sole=0x383838,
        hood=True,
        glasses=True,
        hairstyle='fluffy',
    ),
    'customer_d': dict(
        height=1.69,
        skin=0xc68e66,
        hair=0x3a2d27,
        top=0xa65c42,
        inner=0xf0e8d8,
        pants=0x4f4a43,
        shoe=0x3e2f26,
        sole=0x201b17,
        cardigan=True,
        hairstyle='curly',
    ),
}


def build_character(name, st):
    reset_scene()
    k = st['height'] / 1.68

    def P(x, y, z):
        return (x * k, y * k, z * k)

    skin = make_mat('skin', st['skin'], 0.58)
    hair = make_mat('hair', st['hair'], 0.72)
    top_m = make_mat('top', st['top'], 0.80)
    inner_m = make_mat('inner', st['inner'], 0.82)
    pants_m = make_mat('pants', st['pants'], 0.84)
    shoe_m = make_mat('shoe', st['shoe'], 0.55)
    sole_m = make_mat('sole', st['sole'], 0.85)
    eye_m = make_mat('eye', 0x261d18, 0.25)
    brow_m = make_mat('brow', st['hair'], 0.75)
    lip_m = make_mat('lip', 0xb6756b, 0.60)
    blush_m = make_mat('blush', 0xe4a595, 0.68)

    # Joint hierarchy
    j_root = make_empty('J_root', (0, 0, 0))
    j_hips = make_empty('J_hips', P(0, 0, 0.90), j_root)
    j_chest = make_empty('J_chest', P(0, 0, 1.06), j_hips)
    j_neck = make_empty('J_neck', P(0, 0, 1.40), j_chest)
    j_head = make_empty('J_head', P(0, 0, 1.47), j_neck)

    J = {}
    for side, sx in (('L', 1), ('R', -1)):
        J[f'sh_{side}'] = make_empty(f'J_shoulder_{side}', P(0.185 * sx, 0.0, 1.355), j_chest)
        J[f'el_{side}'] = make_empty(f'J_elbow_{side}', P(0.205 * sx, 0.0, 1.095), J[f'sh_{side}'])
        J[f'th_{side}'] = make_empty(f'J_thigh_{side}', P(0.088 * sx, 0.0, 0.88), j_hips)
        J[f'kn_{side}'] = make_empty(f'J_knee_{side}', P(0.088 * sx, 0.0, 0.47), J[f'th_{side}'])

    # --- Torso ---
    torso_rings = [
        (0.90, 0.146, 0.104),
        (1.00, 0.145, 0.102),
        (1.12, 0.150, 0.105),
        (1.24, 0.165, 0.112),
        (1.33, 0.172, 0.110),
        (1.38, 0.150, 0.095),
        (1.41, 0.075, 0.062),
    ]
    if st.get('coat'):
        torso_rings = [(0.64, 0.178, 0.130), (0.76, 0.168, 0.120)] + torso_rings[1:]
    torso = make_loft('torso', top_m, [(z * k, rx * k, ry * k) for z, rx, ry in torso_rings], seg=20)
    add_subsurf(torso, 1)
    attach_world(torso, j_chest)

    # Collar
    collar = make_loft('collar', top_m, [(1.38 * k, 0.072 * k, 0.062 * k), (1.44 * k, 0.062 * k, 0.056 * k)], seg=16)
    attach_world(collar, j_chest)

    # Double-breasted chef buttons & neckerchief
    if st.get('double_breasted'):
        btn_m = make_mat('chef_btn', 0x242426, 0.35)
        for bx in (-0.042, 0.042):
            for bz in (1.06, 1.15, 1.24, 1.32):
                b = make_sphere('btn', btn_m, 0.011 * k, (8, 6), loc=P(bx, -0.108, bz))
                attach_world(b, j_chest)
    if st.get('neckerchief'):
        nc_m = make_mat('neckerchief', st['neckerchief'], 0.78)
        nc = make_loft('neckerchief', nc_m, [(1.36 * k, 0.088 * k, 0.076 * k), (1.425 * k, 0.074 * k, 0.066 * k)], seg=16)
        attach_world(nc, j_chest)
        knot = make_sphere('nc_knot', nc_m, 1.0, (10, 8), loc=P(0.0, -0.085, 1.35), scale=P(0.036, 0.024, 0.045))
        attach_world(knot, j_chest)

    # Bistro / chef waist apron (front wrap so walking legs remain clean)
    if st.get('apron'):
        ap_m = make_mat('apron', st['apron'], 0.82)
        ap_waist = make_loft('apron_waist', ap_m, [
            (0.86 * k, 0.156 * k, 0.112 * k),
            (0.95 * k, 0.155 * k, 0.111 * k),
        ], seg=20)
        attach_world(ap_waist, j_hips)
        ap_front = make_rbox('apron_skirt', ap_m, P(0.26, 0.025, 0.38), loc=P(0.0, -0.106, 0.72), bevel=0.008)
        attach_world(ap_front, j_hips)
        ap_pocket = make_rbox('apron_pocket', make_mat('apron_pk', st['apron'], 0.88), P(0.14, 0.018, 0.10), loc=P(0.0, -0.118, 0.78), bevel=0.004)
        attach_world(ap_pocket, j_hips)

    # Open blazer / cardigan inner shirt panel
    if st.get('blazer') or st.get('cardigan'):
        sh = make_rbox('inner_shirt', inner_m, P(0.11, 0.022, 0.30), loc=P(0, -0.102, 1.21), bevel=0.008)
        attach_world(sh, j_chest)

    # Scarf
    if st.get('scarf'):
        sc_m = make_mat('scarf', st['scarf'], 0.85)
        sc_ring = make_loft('scarf', sc_m, [(1.36 * k, 0.105 * k, 0.095 * k), (1.445 * k, 0.095 * k, 0.085 * k)], seg=18)
        attach_world(sc_ring, j_chest)
        sc_tail = make_rbox('scarf_tail', sc_m, P(0.065, 0.024, 0.24), loc=P(0.055, -0.110, 1.25), bevel=0.008)
        attach_world(sc_tail, j_chest)

    # Hoodie hood
    if st.get('hood'):
        hd = make_sphere('hood', top_m, 1.0, (14, 10), loc=P(0, 0.075, 1.40), scale=P(0.125, 0.075, 0.065))
        attach_world(hd, j_chest)

    # Delivery thermal backpack
    if st.get('delivery_bag'):
        bag_m = make_mat('delivery_bag', st['delivery_bag'], 0.62)
        strap_m = make_mat('strap', 0x26282b, 0.78)
        strip_m = make_mat('refl', 0xe8e2cf, 0.35)
        box = make_rbox('deliv_pack', bag_m, P(0.32, 0.24, 0.36), loc=P(0, 0.23, 1.18), bevel=0.022)
        attach_world(box, j_chest)
        stripe = make_rbox('deliv_stripe', strip_m, P(0.325, 0.015, 0.045), loc=P(0, 0.348, 1.22), bevel=0.004)
        attach_world(stripe, j_chest)
        for sx in (-0.11, 0.11):
            st_o = make_rbox('strap', strap_m, P(0.032, 0.22, 0.26), loc=P(sx, 0.01, 1.23), bevel=0.006)
            attach_world(st_o, j_chest)

    # Satchel bag
    if st.get('satchel'):
        sat_m = make_mat('satchel', st['satchel'], 0.55)
        sat = make_rbox('satchel', sat_m, P(0.07, 0.20, 0.18), loc=P(-0.18, 0.02, 0.90), bevel=0.012)
        attach_world(sat, j_hips)

    # Pelvis
    pelvis = make_loft('pelvis', pants_m, [
        (0.78 * k, 0.132 * k, 0.095 * k),
        (0.86 * k, 0.148 * k, 0.103 * k),
        (0.93 * k, 0.149 * k, 0.103 * k),
    ], seg=20)
    add_subsurf(pelvis, 1)
    attach_world(pelvis, j_hips)

    # --- Head & Face (natural cozy miniature proportion) ---
    attach_world(make_cyl('neck', skin, 0.043 * k, 0.11 * k, loc=P(0, 0.004, 1.445), seg=12), j_neck)
    attach_world(make_sphere('skull', skin, 1.0, (20, 14), loc=P(0, 0, 1.565), scale=P(0.096, 0.102, 0.114)), j_head)
    attach_world(make_sphere('jaw', skin, 1.0, (16, 10), loc=P(0, -0.016, 1.515), scale=P(0.074, 0.082, 0.066)), j_head)
    attach_world(make_sphere('nose', skin, 1.0, (10, 8), loc=P(0, -0.102, 1.552), scale=P(0.013, 0.015, 0.018)), j_head)

    for sx in (-1, 1):
        attach_world(make_sphere('eye', eye_m, 1.0, (10, 8), loc=P(0.034 * sx, -0.095, 1.576), scale=P(0.011, 0.007, 0.013)), j_head)
        br = make_rbox('brow', brow_m, P(0.030, 0.007, 0.006), loc=P(0.035 * sx, -0.099, 1.600), bevel=0.002)
        br.rotation_euler = (0, math.radians(-6 * sx), 0)
        attach_world(br, j_head)
        attach_world(make_sphere('ear', skin, 1.0, (10, 8), loc=P(0.095 * sx, 0.004, 1.560), scale=P(0.012, 0.020, 0.026)), j_head)
        attach_world(make_sphere('cheek', blush_m, 1.0, (8, 6), loc=P(0.052 * sx, -0.089, 1.542), scale=P(0.015, 0.005, 0.010)), j_head)
    attach_world(make_rbox('mouth', lip_m, P(0.024, 0.006, 0.005), loc=P(0, -0.098, 1.518), bevel=0.002), j_head)

    if st.get('glasses'):
        gl_m = make_mat('glasses', 0x2b2520, 0.3, 0.4)
        for sx in (-1, 1):
            ring = make_cyl('g_frame', gl_m, 0.022 * k, 0.006 * k, loc=P(0.036 * sx, -0.104, 1.576), rot=(math.pi / 2, 0, 0), seg=14)
            attach_world(ring, j_head)
        attach_world(make_rbox('g_bridge', gl_m, P(0.026, 0.006, 0.005), loc=P(0, -0.105, 1.580), bevel=0.001), j_head)

    # Hair styles
    hs = st.get('hairstyle', 'short')
    hair_clumps = [
        ((0, 0.010, 1.618), (0.103, 0.110, 0.078), (0, 0, 0)),
        ((0, 0.036, 1.568), (0.100, 0.088, 0.098), (0, 0, 0)),
        ((0, -0.068, 1.640), (0.082, 0.042, 0.032), (math.radians(-22), 0, 0)),
        ((-0.086, -0.015, 1.590), (0.025, 0.055, 0.052), (0, 0, 0)),
        ((0.086, -0.015, 1.590), (0.025, 0.055, 0.052), (0, 0, 0)),
    ]
    if hs == 'bob':
        hair_clumps += [
            ((-0.092, 0.005, 1.525), (0.034, 0.066, 0.085), (0, 0, 0)),
            ((0.092, 0.005, 1.525), (0.034, 0.066, 0.085), (0, 0, 0)),
            ((0, 0.068, 1.505), (0.096, 0.052, 0.082), (0, 0, 0)),
        ]
    elif hs == 'fluffy':
        hair_clumps += [
            ((0, 0.0, 1.672), (0.070, 0.065, 0.038), (0, 0, 0)),
            ((-0.045, -0.078, 1.638), (0.040, 0.030, 0.030), (0, 0, 0)),
            ((0.048, -0.078, 1.638), (0.040, 0.030, 0.030), (0, 0, 0)),
        ]
    elif hs == 'curly':
        hair_clumps += [
            ((-0.075, 0.02, 1.62), (0.046, 0.046, 0.046), (0, 0, 0)),
            ((0.075, 0.02, 1.62), (0.046, 0.046, 0.046), (0, 0, 0)),
            ((0.0, 0.02, 1.67), (0.068, 0.062, 0.048), (0, 0, 0)),
        ]
    for i, (loc, sca, rot) in enumerate(hair_clumps):
        attach_world(make_sphere(f'hair_{i}', hair, 1.0, (14, 10), loc=P(*loc), scale=P(*sca), rot=rot), j_head)

    # Chef toque hat
    if st.get('chef_hat'):
        hat_m = make_mat('chef_hat', 0xf6f3ec, 0.85)
        band = make_loft('hat_band', hat_m, [
            (1.62 * k, 0.098 * k, 0.104 * k),
            (1.70 * k, 0.102 * k, 0.108 * k),
            (1.80 * k, 0.125 * k, 0.128 * k),
            (1.87 * k, 0.108 * k, 0.112 * k),
            (1.90 * k, 0.045 * k, 0.045 * k),
        ], seg=20)
        add_subsurf(band, 1)
        attach_world(band, j_head)

    # Courier cap
    if st.get('cap'):
        cap_m = make_mat('cap', st['cap'], 0.78)
        dome = make_sphere('cap_dome', cap_m, 1.0, (16, 10), loc=P(0, 0.005, 1.628), scale=P(0.104, 0.112, 0.066))
        attach_world(dome, j_head)
        brim = make_rbox('cap_brim', cap_m, P(0.14, 0.11, 0.012), loc=P(0, -0.105, 1.618), bevel=0.005, rot=(math.radians(8), 0, 0))
        attach_world(brim, j_head)

    # --- Arms (with seamless joint spheres so close-ups show zero pinching) ---
    for side, sx in (('L', 1), ('R', -1)):
        sleeve_m = top_m
        forearm_m = skin if st.get('rolled_sleeves') else top_m
        attach_world(make_sphere(f'shcap_{side}', sleeve_m, 0.053 * k, (12, 10), loc=P(0.185 * sx, 0, 1.355)), J[f'sh_{side}'])
        up = make_loft(f'uarm_{side}', sleeve_m, [
            (1.07 * k, 0.043 * k, 0.042 * k, sx * 0.205 * k, 0),
            (1.22 * k, 0.048 * k, 0.047 * k, sx * 0.198 * k, 0),
            (1.34 * k, 0.054 * k, 0.052 * k, sx * 0.188 * k, 0),
            (1.39 * k, 0.046 * k, 0.044 * k, sx * 0.172 * k, 0),
        ], seg=12)
        add_subsurf(up, 1)
        attach_world(up, J[f'sh_{side}'])

        attach_world(make_sphere(f'elcap_{side}', forearm_m, 0.043 * k, (12, 10), loc=P(0.205 * sx, 0, 1.095)), J[f'el_{side}'])
        fo = make_loft(f'farm_{side}', forearm_m, [
            (0.86 * k, 0.036 * k, 0.036 * k, sx * 0.208 * k, 0),
            (1.00 * k, 0.040 * k, 0.040 * k, sx * 0.206 * k, 0),
            (1.12 * k, 0.044 * k, 0.043 * k, sx * 0.204 * k, 0),
        ], seg=12)
        add_subsurf(fo, 1)
        attach_world(fo, J[f'el_{side}'])

        hand = make_sphere(f'hand_{side}', skin, 1.0, (12, 10), loc=P(0.208 * sx, -0.004, 0.835), scale=P(0.028, 0.038, 0.048))
        attach_world(hand, J[f'el_{side}'])

        # Chef's wok spatula in right hand
        if side == 'R' and st.get('spatula'):
            metal_m = make_mat('spat_metal', 0xc9cdd1, 0.28, 0.85)
            wood_m = make_mat('spat_wood', 0x7b4e2d, 0.65)
            shaft = make_cyl('spat_shaft', metal_m, 0.007 * k, 0.30 * k, loc=P(-0.208, -0.14, 0.835), rot=(math.pi / 2, 0, 0), seg=8)
            attach_world(shaft, J['el_R'])
            grip = make_cyl('spat_grip', wood_m, 0.012 * k, 0.11 * k, loc=P(-0.208, 0.02, 0.835), rot=(math.pi / 2, 0, 0), seg=10)
            attach_world(grip, J['el_R'])
            blade = make_rbox('spat_blade', metal_m, P(0.075, 0.085, 0.008), loc=P(-0.208, -0.30, 0.835), bevel=0.003)
            attach_world(blade, J['el_R'])

    # --- Legs & Shoes (with seamless hip & knee joint spheres) ---
    for side, sx in (('L', 1), ('R', -1)):
        attach_world(make_sphere(f'hipcap_{side}', pants_m, 0.073 * k, (12, 10), loc=P(0.088 * sx, 0, 0.88)), J[f'th_{side}'])
        th = make_loft(f'thigh_{side}', pants_m, [
            (0.45 * k, 0.056 * k, 0.056 * k, sx * 0.088 * k, 0),
            (0.66 * k, 0.068 * k, 0.068 * k, sx * 0.088 * k, 0),
            (0.90 * k, 0.076 * k, 0.074 * k, sx * 0.088 * k, 0),
        ], seg=14)
        add_subsurf(th, 1)
        attach_world(th, J[f'th_{side}'])

        attach_world(make_sphere(f'kneecap_{side}', pants_m, 0.055 * k, (12, 10), loc=P(0.088 * sx, 0, 0.47)), J[f'kn_{side}'])
        sh = make_loft(f'shin_{side}', pants_m, [
            (0.07 * k, 0.045 * k, 0.045 * k, sx * 0.088 * k, 0),
            (0.28 * k, 0.051 * k, 0.051 * k, sx * 0.088 * k, 0),
            (0.49 * k, 0.056 * k, 0.056 * k, sx * 0.088 * k, 0),
        ], seg=14)
        add_subsurf(sh, 1)
        attach_world(sh, J[f'kn_{side}'])

        shoe_up = make_rbox(f'shoe_{side}', shoe_m, P(0.095, 0.21, 0.065), loc=P(0.088 * sx, -0.032, 0.052), bevel=0.018)
        attach_world(shoe_up, J[f'kn_{side}'])
        sole = make_rbox(f'sole_{side}', sole_m, P(0.100, 0.22, 0.022), loc=P(0.088 * sx, -0.032, 0.012), bevel=0.006)
        attach_world(sole, J[f'kn_{side}'])

    bake_and_attach_all()

    # Merge mesh children per joint for low draw calls while keeping full articulated joint hierarchy!
    for joint in [j_hips, j_chest, j_neck, j_head] + list(J.values()):
        join_children_by_parent(joint)

    out_path = os.path.join(OUT_DIR, f'{name}.glb')
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_yup=True,
        export_apply=False,
        export_materials='EXPORT',
        export_normals=True,
        export_texcoords=False,
    )
    print(f'Exported {out_path} ({os.path.getsize(out_path) // 1024} KB)')


for char_name, spec in CHARACTERS.items():
    build_character(char_name, spec)

print('All 7 Blender characters generated successfully.')
