"""Builds 7 handcrafted Stop-Motion Miniature Theater 3D characters with true Armature skinning.

Aesthetic direction:
  Aardman / Wes Anderson stop-motion clay figurine meets Two Point Museum cozy comedy.
  - Charming 1:3.7 - 1:4.1 stylized proportions with distinct body silhouettes (plump chef,
    lanky waiter, chic beret food blogger, tired Wall Street office worker, round-shouldered
    student, jolly neighborhood uncle, energetic NYC delivery courier).
  - TRUE single-mesh seamless limbs bound to a real Blender Armature with smooth cosine-blended
    vertex weights (zero wooden-puppet gaps or sphere joints!).
  - Clean curved UV-mapped FacePatch (material name 'mat_face') on the front of the head so
    Three.js can dynamically swap crisp hand-painted stop-motion expressions at runtime
    (happy / mischief / shock / yum / spicy).

Coordinate convention:
  Blender: Z-up, character faces -Y.
  glTF export (export_yup=True): Y-up, character faces +Z.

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


def smoothstep(edge0, edge1, x):
    if abs(edge1 - edge0) < 1e-6:
        return 1.0 if x >= edge1 else 0.0
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


_mats = {}


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()
    return bpy.context.scene


def make_mat(name, hex_val, rough=0.78, metal=0.0, alpha=1.0):
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*srgb(hex_val), 1.0)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if alpha < 1.0:
        bsdf.inputs['Alpha'].default_value = alpha
        m.blend_method = 'BLEND'
    _mats[name] = m
    return m


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def mesh_from_bm(name, bm, material, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    me.materials.append(material)
    return link(bpy.data.objects.new(name, me))


def make_sphere(name, material, r=1.0, seg=(20, 14), loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=r)
    o = mesh_from_bm(name, bm, material, smooth=True)
    o.location = loc
    o.scale = scale
    o.rotation_euler = rot
    return o


def make_cyl(name, material, r1, depth, loc=(0, 0, 0), rot=(0, 0, 0), seg=18, r2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=seg,
        radius1=r1, radius2=r1 if r2 is None else r2, depth=depth
    )
    o = mesh_from_bm(name, bm, material, smooth=True)
    o.location = loc
    o.rotation_euler = rot
    return o


def make_rbox(name, material, size, loc=(0, 0, 0), bevel=0.02, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    o = mesh_from_bm(name, bm, material, smooth=True)
    o.location = loc
    o.rotation_euler = rot
    if bevel > 0:
        m = o.modifiers.new('bevel', 'BEVEL')
        m.width = bevel
        m.segments = 2
    return o


def make_loft(name, material, rings, seg=22, cap=True, smooth=True):
    """rings: [(z, rx, ry, cx=0, cy=0), ...]"""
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


def make_face_patch(name, material, head_center, rx, ry, rz):
    """Creates a clean UV-mapped curved patch hugging the front (-Y) of the clay head."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new('UVMap')
    u_steps = 12
    v_steps = 10
    grid = []
    # Cover front azimuth from -52 deg to +52 deg and elevation from -36 deg to +38 deg
    for iv in range(v_steps + 1):
        v_t = iv / v_steps
        phi = math.radians(-34 + 72 * v_t)  # elevation
        row = []
        for iu in range(u_steps + 1):
            u_t = iu / u_steps
            theta = math.radians(-52 + 104 * u_t)  # left-to-right across front (-Y)
            # Offset outward by 1.028 so it floats cleanly above head skin without z-fighting
            px = head_center[0] + math.sin(theta) * math.cos(phi) * rx * 1.032
            py = head_center[1] - math.cos(theta) * math.cos(phi) * ry * 1.032
            pz = head_center[2] + math.sin(phi) * rz * 1.032
            row.append(bm.verts.new((px, py, pz)))
        grid.append(row)

    for iv in range(v_steps):
        for iu in range(u_steps):
            v00 = grid[iv][iu]
            v10 = grid[iv][iu + 1]
            v11 = grid[iv + 1][iu + 1]
            v01 = grid[iv + 1][iu]
            f = bm.faces.new((v00, v10, v11, v01))
            f.smooth = True
            uvs = [
                (iu / u_steps, iv / v_steps),
                ((iu + 1) / u_steps, iv / v_steps),
                ((iu + 1) / u_steps, (iv + 1) / v_steps),
                (iu / u_steps, (iv + 1) / v_steps),
            ]
            for loop, uv in zip(f.loops, uvs):
                loop[uv_layer].uv = uv

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_from_bm(name, bm, material, smooth=True)


def add_subsurf(obj, levels=1):
    m = obj.modifiers.new('sub', 'SUBSURF')
    m.levels = levels
    m.render_levels = levels
    return obj


# 7 Unmistakably Distinct Stop-Motion NYC Neighborhood Personalities!
CHARACTERS = {
    'chef': dict(
        # Short, stout, rosy-cheeked Master Chef Zhang with thick handlebar mustache
        height=1.52,
        belly=1.36,
        shoulder=1.18,
        head_scale=1.10,
        head_aspect=(1.10, 1.04, 0.96),
        skin=0xe8b288,
        nose_col=0xd89370,
        hair=0x2a2422,
        top=0xf2eadc,
        inner=0xf2eadc,
        pants=0x30363e,
        shoe=0x2a211c,
        apron=0x2f4d3f,
        neckerchief=0xa83428,
        chef_hat=True,
        double_breasted=True,
        mustache=0x38322f,
        hairstyle='side_tufts',
        spatula=True,
    ),
    'sous_chef': dict(
        # Energetic chubby young apprentice Xiao-Bao with jade cloth headband & brick-red apron!
        height=1.48,
        belly=1.12,
        shoulder=1.02,
        head_scale=1.08,
        head_aspect=(1.04, 1.02, 0.98),
        skin=0xf0c29c,
        nose_col=0xdfa07c,
        hair=0x262120,
        top=0xf3ecde,
        inner=0xf3ecde,
        pants=0x343942,
        shoe=0x2a2320,
        apron=0xa64632,
        headband=0x2f684e,
        hairstyle='quiff',
        rolled_sleeves=True,
        sneakers=True,
    ),
    'waiter': dict(
        # Tall, slender, neat Waiter Ming in burgundy bistro vest & quiff hair
        height=1.66,
        belly=0.80,
        shoulder=0.90,
        head_scale=0.98,
        head_aspect=(0.88, 0.94, 1.10),
        skin=0xf0c5a0,
        nose_col=0xdfa483,
        hair=0x3b281c,
        top=0xf2eadb,
        inner=0xf2eadb,
        vest=0x7c2d29,
        pants=0x2d3138,
        shoe=0x2c2019,
        apron=0x2a2d33,
        bowtie=0x242020,
        hairstyle='quiff',
        rolled_sleeves=True,
    ),
    'courier': dict(
        # Athletic NYC Delivery Rider Marcus — rich brown skin, backward cap, sporty windbreaker
        height=1.64,
        belly=0.96,
        shoulder=1.12,
        head_scale=1.00,
        head_aspect=(0.98, 1.00, 1.04),
        skin=0x7f5239,
        nose_col=0x6e432c,
        hair=0x1c1715,
        top=0x2f4b61,
        inner=0xe5ddd0,
        pants=0x353942,
        shoe=0xf0eae0,
        cap=0x2b5a44,
        cap_backwards=True,
        windbreaker_stripe=0xe2a83c,
        delivery_bag=0xd6842c,
        hairstyle='fade',
    ),
    'customer_a': dict(
        # Petite chic foodie blogger Chloe — wavy auburn hair, tilted beret, pleated A-line midi skirt & handbag
        height=1.46,
        belly=0.90,
        shoulder=0.88,
        head_scale=1.06,
        head_aspect=(0.94, 0.94, 0.98),
        skin=0xf6d5bb,
        nose_col=0xe9b59c,
        hair=0x823e22,
        top=0xe4cfa8,
        inner=0xf5efe2,
        pants=0x2f2b30,
        skirt=0x4a2f38,
        shoe=0x663829,
        scarf=0xa6392c,
        beret=0x942e28,
        handbag=0x5e3422,
        hairstyle='long_wavy',
    ),
    'customer_b': dict(
        # Tall broad-shouldered Wall Street office worker David — tailored blazer lapels, crooked tie & briefcase
        height=1.70,
        belly=1.02,
        shoulder=1.15,
        head_scale=0.98,
        head_aspect=(0.96, 0.96, 1.06),
        skin=0xe6bc98,
        nose_col=0xd59b7c,
        hair=0x2a231f,
        top=0x334459,
        inner=0xf2ede3,
        pants=0x3b4049,
        shoe=0x2a201b,
        blazer=True,
        tie=0xb3382c,
        satchel=0x734529,
        hairstyle='parted',
    ),
    'customer_c': dict(
        # Petite youthful student Mei — twin space-buns with red ties, mustard hoodie with pocket & round glasses
        height=1.45,
        belly=1.04,
        shoulder=0.96,
        head_scale=1.10,
        head_aspect=(1.04, 1.00, 0.96),
        skin=0xf4cea9,
        nose_col=0xe6aa8a,
        hair=0x221b18,
        top=0xc99238,
        inner=0xf0eadc,
        pants=0x3a4a5e,
        shoe=0xf0eae0,
        hood=True,
        kangaroo_pocket=True,
        glasses=True,
        hairstyle='space_buns',
    ),
    'customer_d': dict(
        # Gentle neighborhood elder Auntie Lin — silver chignon with jade hairpin & Chinese frog-button quilted vest
        height=1.44,
        belly=1.16,
        shoulder=1.00,
        head_scale=1.06,
        head_aspect=(1.02, 1.00, 0.98),
        skin=0xdfb088,
        nose_col=0xcd936d,
        hair=0xb5b0a8,
        top=0xe8dec9,
        inner=0xe8dec9,
        tang_vest=0x9c3a2d,
        pants=0x3d3a36,
        shoe=0x3a2d26,
        hairstyle='jade_bun',
    ),
}


def build_character(name, st):
    reset_scene()
    k = st['height'] / 1.54
    b_mul = st['belly']
    s_mul = st['shoulder']
    h_mul = st['head_scale']

    # Matte polymer-clay & soft wool shading (high roughness = handcrafted stop-motion feel!)
    skin_m = make_mat('clay_skin', st['skin'], rough=0.76)
    nose_m = make_mat('clay_nose', st['nose_col'], rough=0.72)
    hair_m = make_mat('clay_hair', st['hair'], rough=0.84)
    top_m = make_mat('wool_top', st['top'], rough=0.88)
    inner_m = make_mat('cotton_inner', st['inner'], rough=0.86)
    pants_m = make_mat('fabric_pants', st['pants'], rough=0.88)
    shoe_m = make_mat('leather_shoe', st['shoe'], rough=0.62)
    sole_m = make_mat('rubber_sole', 0x252220, rough=0.90)
    # Dedicated UV face material slot swapped at runtime by Three.js!
    face_m = make_mat('mat_face', 0xffffff, rough=0.74, alpha=0.01)

    # Key anatomical landmark heights (Stop-motion 1:3.8 ratio — generous expressive head & cozy body!)
    z_ankle = 0.09 * k
    z_knee = 0.34 * k
    z_hip = 0.62 * k
    z_waist = 0.72 * k
    z_chest = 0.96 * k
    z_sh = 1.06 * k
    z_neck = 1.15 * k
    z_head = 1.33 * k

    leg_x = 0.092 * k * (0.95 + 0.08 * b_mul)
    sh_x = 0.195 * k * s_mul
    el_x = 0.228 * k * s_mul
    hand_x = 0.235 * k * s_mul
    z_elbow = 0.85 * k
    z_hand = 0.64 * k

    # Track parts with bone-weighting tags: ('body' | 'head' | 'arm_L' | 'arm_R' | 'leg_L' | 'leg_R' | 'hand_R')
    tagged_objs = []

    def add_part(obj, tag):
        tagged_objs.append((obj, tag))
        return obj

    # 1. Plump Organic Torso & Pelvis (ONE continuous seamless volume!)
    torso_rings = [
        (0.54 * k, 0.148 * k * b_mul, 0.120 * k * b_mul, 0, 0),
        (0.66 * k, 0.175 * k * b_mul, 0.145 * k * b_mul, 0, -0.015 * k * (b_mul - 1.0)),
        (0.78 * k, 0.186 * k * b_mul, 0.156 * k * b_mul, 0, -0.030 * k * (b_mul - 1.0)),
        (0.92 * k, 0.182 * k * s_mul, 0.142 * k * b_mul, 0, -0.012 * k * (b_mul - 1.0)),
        (1.04 * k, 0.180 * k * s_mul, 0.125 * k * s_mul, 0, 0),
        (1.12 * k, 0.142 * k * s_mul, 0.104 * k * s_mul, 0, 0),
        (1.16 * k, 0.072 * k, 0.068 * k, 0, 0),
    ]
    if st.get('coat'):
        torso_rings = [
            (0.42 * k, 0.210 * k * b_mul, 0.175 * k * b_mul, 0, 0),
            (0.54 * k, 0.192 * k * b_mul, 0.155 * k * b_mul, 0, 0),
        ] + torso_rings[1:]
    torso = make_loft('torso', top_m, torso_rings, seg=24)
    add_subsurf(torso, 1)
    add_part(torso, 'body')

    # Cozy sculpted collar ring
    collar = make_loft('collar', top_m, [
        (1.12 * k, 0.095 * k, 0.088 * k),
        (1.18 * k, 0.082 * k, 0.076 * k),
    ], seg=18)
    add_part(collar, 'body')

    # Outfit details (vest, Tang quilted vest, A-line skirt, lapels, pocket, neckerchief, apron, tie, scarf, delivery pack)
    if st.get('vest'):
        vest_m = make_mat('waiter_vest', st['vest'], 0.82)
        vest = make_loft('vest', vest_m, [
            (0.68 * k, 0.184 * k * b_mul, 0.152 * k * b_mul),
            (0.84 * k, 0.190 * k * b_mul, 0.156 * k * b_mul),
            (1.02 * k, 0.188 * k * s_mul, 0.138 * k * s_mul),
            (1.09 * k, 0.156 * k * s_mul, 0.118 * k * s_mul),
        ], seg=22)
        add_part(vest, 'body')
        # Crisp white shirt V-triangle on front of vest
        add_part(make_rbox('vest_v', inner_m, (0.095 * k, 0.04 * k, 0.22 * k),
                           loc=(0, -0.132 * k * b_mul, 1.03 * k), bevel=0.01 * k), 'body')
        # Gold vest buttons
        vbtn_m = make_mat('gold_btn', 0xd6a952, 0.35, 0.72)
        for bz in (0.76, 0.84, 0.92):
            add_part(make_sphere('vbtn', vbtn_m, 0.011 * k, (8, 6),
                                 loc=(0, -0.156 * k * b_mul, bz * k)), 'body')

    if st.get('tang_vest'):
        # Authentic quilted Chinese Tang stand-collar vest with golden frog buttons!
        tv_m = make_mat('tang_vest', st['tang_vest'], 0.84)
        trim_m = make_mat('tang_gold', 0xd8a84f, 0.42, 0.55)
        tv = make_loft('tang_vest', tv_m, [
            (0.56 * k, 0.175 * k * b_mul, 0.145 * k * b_mul),
            (0.76 * k, 0.194 * k * b_mul, 0.162 * k * b_mul),
            (0.98 * k, 0.190 * k * s_mul, 0.148 * k * s_mul),
            (1.11 * k, 0.152 * k * s_mul, 0.116 * k * s_mul),
        ], seg=22)
        add_part(tv, 'body')
        # Stand Mandarin collar
        mcol = make_loft('mandarin_col', tv_m, [
            (1.11 * k, 0.105 * k, 0.096 * k),
            (1.195 * k, 0.096 * k, 0.088 * k),
        ], seg=18)
        add_part(mcol, 'body')
        # 4 golden traditional Chinese frog clasps down center front
        for bz in (0.72, 0.83, 0.94, 1.05):
            add_part(make_rbox('frog', trim_m, (0.072 * k, 0.022 * k, 0.016 * k),
                               loc=(0, -0.158 * k * b_mul, bz * k), bevel=0.005 * k), 'body')

    if st.get('skirt'):
        # Chic flared A-line pleated midi skirt (completely distinct silhouette from trousers!)
        sk_m = make_mat('midi_skirt', st['skirt'], 0.86)
        sk = make_loft('skirt', sk_m, [
            (0.28 * k, 0.245 * k, 0.215 * k),
            (0.42 * k, 0.212 * k, 0.182 * k),
            (0.56 * k, 0.182 * k * b_mul, 0.152 * k * b_mul),
            (0.70 * k, 0.172 * k * b_mul, 0.142 * k * b_mul),
        ], seg=24)
        add_subsurf(sk, 1)
        add_part(sk, 'body')

    if st.get('windbreaker_stripe'):
        ws_m = make_mat('wb_stripe', st['windbreaker_stripe'], 0.72)
        ws = make_loft('wb_band', ws_m, [
            (0.84 * k, 0.192 * k * s_mul, 0.152 * k * b_mul),
            (0.92 * k, 0.190 * k * s_mul, 0.148 * k * b_mul),
        ], seg=22)
        add_part(ws, 'body')

    if st.get('kangaroo_pocket'):
        pk_m = make_mat('hoodie_pocket', st['top'], 0.92)
        add_part(make_rbox('pocket', pk_m, (0.21 * k, 0.045 * k, 0.13 * k),
                           loc=(0, -0.155 * k * b_mul, 0.72 * k), bevel=0.018 * k), 'body')

    if st.get('handbag'):
        hb_m = make_mat('handbag', st['handbag'], 0.56)
        clasp_m = make_mat('hb_gold', 0xd6a646, 0.30, 0.80)
        add_part(make_rbox('handbag', hb_m, (0.075 * k, 0.16 * k, 0.14 * k),
                           loc=(-0.215 * k, -0.02 * k, 0.62 * k), bevel=0.018 * k), 'body')
        add_part(make_sphere('hb_clasp', clasp_m, 0.014 * k, (8, 6),
                             loc=(-0.255 * k, -0.02 * k, 0.64 * k)), 'body')

    if st.get('double_breasted'):
        btn_m = make_mat('wood_btn', 0x3a2c24, 0.65)
        for bx in (-0.052, 0.052):
            for bz in (0.76, 0.86, 0.96, 1.05):
                by = -0.145 * k * b_mul - 0.015 * k * (b_mul - 1.0)
                add_part(make_sphere('btn', btn_m, 0.014 * k, (10, 8), loc=(bx * k, by, bz * k)), 'body')

    if st.get('neckerchief'):
        nc_m = make_mat('neckerchief', st['neckerchief'], 0.85)
        nc = make_loft('nc', nc_m, [
            (1.10 * k, 0.118 * k, 0.108 * k),
            (1.175 * k, 0.095 * k, 0.088 * k),
        ], seg=18)
        add_part(nc, 'body')
        knot = make_sphere('nc_knot', nc_m, 1.0, (12, 8), loc=(0, -0.115 * k, 1.08 * k), scale=(0.048 * k, 0.032 * k, 0.055 * k))
        add_part(knot, 'body')

    if st.get('bowtie'):
        bt_m = make_mat('bowtie', st['bowtie'], 0.78)
        for sx in (-1, 1):
            wing = make_sphere('bt_w', bt_m, 1.0, (10, 8), loc=(0.034 * sx * k, -0.105 * k, 1.12 * k), scale=(0.036 * k, 0.018 * k, 0.026 * k))
            add_part(wing, 'body')
        add_part(make_sphere('bt_c', bt_m, 0.016 * k, (10, 8), loc=(0, -0.112 * k, 1.12 * k)), 'body')

    if st.get('apron'):
        ap_m = make_mat('apron', st['apron'], 0.88)
        ap_band = make_loft('ap_band', ap_m, [
            (0.68 * k, 0.188 * k * b_mul, 0.158 * k * b_mul, 0, -0.022 * k * (b_mul - 1.0)),
            (0.76 * k, 0.194 * k * b_mul, 0.163 * k * b_mul, 0, -0.026 * k * (b_mul - 1.0)),
        ], seg=22)
        add_part(ap_band, 'body')
        ap_skirt = make_rbox(
            'ap_skirt', ap_m,
            (0.30 * k * b_mul, 0.035 * k, 0.34 * k),
            loc=(0, -0.150 * k * b_mul - 0.015 * k * (b_mul - 1.0), 0.56 * k),
            bevel=0.014 * k
        )
        add_part(ap_skirt, 'body')

    if st.get('blazer') or st.get('cardigan'):
        add_part(
            make_rbox('inner_sh', inner_m, (0.12 * k, 0.04 * k, 0.32 * k),
                      loc=(0, -0.132 * k * b_mul, 0.94 * k), bevel=0.012 * k),
            'body'
        )
        if st.get('blazer'):
            # Tailored suit jacket notch lapels!
            lap_m = make_mat('blazer_lapel', st['top'], 0.80)
            for sx in (-1, 1):
                add_part(make_rbox(f'lapel_{sx}', lap_m, (0.048 * k, 0.028 * k, 0.24 * k),
                                   loc=(sx * 0.072 * k, -0.145 * k * b_mul, 0.98 * k),
                                   bevel=0.008 * k, rot=(0, sx * math.radians(14), 0)), 'body')
    if st.get('tie'):
        tie_m = make_mat('tie', st['tie'], 0.78)
        t_obj = make_rbox('tie', tie_m, (0.044 * k, 0.024 * k, 0.25 * k),
                          loc=(0.01 * k, -0.152 * k * b_mul, 0.94 * k), bevel=0.008 * k,
                          rot=(0, math.radians(-8), 0))  # playfully crooked Wall Street tie!
        add_part(t_obj, 'body')

    if st.get('scarf'):
        sc_m = make_mat('scarf', st['scarf'], 0.90)
        sc = make_loft('scarf', sc_m, [
            (1.09 * k, 0.135 * k, 0.125 * k),
            (1.19 * k, 0.122 * k, 0.115 * k),
        ], seg=20)
        add_part(sc, 'body')
        add_part(make_rbox('sc_tail', sc_m, (0.075 * k, 0.034 * k, 0.22 * k),
                           loc=(0.065 * k, -0.145 * k, 0.98 * k), bevel=0.014 * k), 'body')

    if st.get('hood'):
        add_part(make_sphere('hood', top_m, 1.0, (16, 10),
                             loc=(0, 0.105 * k, 1.13 * k), scale=(0.155 * k, 0.095 * k, 0.080 * k)), 'body')

    if st.get('delivery_bag'):
        bag_m = make_mat('deliv_bag', st['delivery_bag'], 0.72)
        refl_m = make_mat('deliv_refl', 0xf2ebd9, 0.42)
        add_part(make_rbox('deliv_pack', bag_m, (0.34 * k, 0.26 * k, 0.36 * k),
                           loc=(0, 0.25 * k, 0.92 * k), bevel=0.032 * k), 'body')
        add_part(make_rbox('deliv_strip', refl_m, (0.348 * k, 0.02 * k, 0.05 * k),
                           loc=(0, 0.378 * k, 0.96 * k), bevel=0.006 * k), 'body')

    if st.get('satchel'):
        sat_m = make_mat('satchel', st['satchel'], 0.68)
        add_part(make_rbox('satchel', sat_m, (0.08 * k, 0.22 * k, 0.18 * k),
                           loc=(-0.21 * k * b_mul, 0.02 * k, 0.66 * k), bevel=0.018 * k), 'body')

    # 2. SEAMLESS SINGLE-PIECE ARMS (shoulder -> elbow -> cuff -> plump mitten hand)
    for side, sx in (('L', 1), ('R', -1)):
        arm_tag = f'arm_{side}'
        sleeve_m = top_m
        # One continuous loft from inside shoulder straight to wrist!
        arm_rings = [
            (z_hand + 0.04 * k, 0.048 * k, 0.046 * k, sx * hand_x, 0),
            (z_hand + 0.12 * k, 0.054 * k, 0.052 * k, sx * (hand_x * 0.99), 0),
            (z_elbow, 0.060 * k, 0.058 * k, sx * el_x, 0),
            (z_elbow + 0.10 * k, 0.066 * k, 0.064 * k, sx * ((el_x + sh_x) * 0.5), 0),
            (z_sh, 0.072 * k, 0.068 * k, sx * sh_x, 0),
            (z_sh + 0.03 * k, 0.060 * k, 0.058 * k, sx * (sh_x * 0.78), 0),
        ]
        arm = make_loft(f'arm_{side}', sleeve_m, arm_rings, seg=16)
        add_subsurf(arm, 1)
        add_part(arm, arm_tag)

        # Plump stop-motion clay hand + thumb
        hand_m = skin_m
        hand = make_sphere(f'hand_{side}', hand_m, 1.0, (14, 10),
                           loc=(sx * hand_x, -0.006 * k, z_hand),
                           scale=(0.044 * k, 0.052 * k, 0.056 * k))
        add_part(hand, arm_tag)
        thumb = make_sphere(f'thumb_{side}', hand_m, 1.0, (10, 8),
                            loc=(sx * (hand_x - 0.024 * k), -0.042 * k, z_hand + 0.012 * k),
                            scale=(0.020 * k, 0.022 * k, 0.028 * k))
        add_part(thumb, arm_tag)

        # Chef's wooden-handled wok spatula in right hand
        if side == 'R' and st.get('spatula'):
            metal_m = make_mat('spat_metal', 0xd3d8dc, 0.30, 0.72)
            wood_m = make_mat('spat_wood', 0x865634, 0.68)
            add_part(make_cyl('sp_sh', metal_m, 0.009 * k, 0.28 * k,
                              loc=(-hand_x, -0.15 * k, z_hand), rot=(math.pi / 2, 0, 0), seg=10), 'hand_R')
            add_part(make_cyl('sp_gr', wood_m, 0.015 * k, 0.11 * k,
                              loc=(-hand_x, 0.02 * k, z_hand), rot=(math.pi / 2, 0, 0), seg=10), 'hand_R')
            add_part(make_rbox('sp_bl', metal_m, (0.088 * k, 0.095 * k, 0.010 * k),
                               loc=(-hand_x, -0.30 * k, z_hand), bevel=0.004 * k), 'hand_R')

    # 3. SEAMLESS SINGLE-PIECE LEGS + TROUSER CUFFS + SOCKS + SCULPTED FOOTWEAR
    is_sneaker = st.get('cap') or st.get('hood')
    sock_m = make_mat('sock_knit', 0xede6d6 if is_sneaker else 0x3b3836, rough=0.90)
    foxing_m = make_mat('shoe_foxing', 0xf0ebe0 if is_sneaker else 0x2a221d, rough=0.68)
    lace_m = make_mat('shoe_lace', 0xf5f0e4, rough=0.82)
    cuff_m = make_mat('pants_cuff', st['pants'], rough=0.92)

    for side, sx in (('L', 1), ('R', -1)):
        leg_tag = f'leg_{side}'
        lx = sx * leg_x
        # Continuous seamless trouser leg from hip through knee down to rolled trouser cuff
        leg_rings = [
            (z_ankle + 0.04 * k, 0.062 * k, 0.062 * k, lx, 0),
            (z_ankle + 0.14 * k, 0.066 * k, 0.066 * k, lx, 0),
            (z_knee, 0.072 * k, 0.072 * k, lx, 0),
            (z_knee + 0.14 * k, 0.082 * k, 0.082 * k, lx, 0),
            (z_hip, 0.094 * k, 0.090 * k, lx, 0),
            (z_hip + 0.05 * k, 0.088 * k, 0.084 * k, lx * 0.75, 0),
        ]
        leg = make_loft(f'leg_{side}', pants_m, leg_rings, seg=16)
        add_subsurf(leg, 1)
        add_part(leg, leg_tag)

        # Subtle rolled trouser hem cuff
        cuff = make_loft(f'cuff_{side}', cuff_m, [
            (z_ankle + 0.025 * k, 0.066 * k, 0.066 * k, lx, 0),
            (z_ankle + 0.052 * k, 0.068 * k, 0.068 * k, lx, 0),
        ], seg=16)
        add_part(cuff, leg_tag)

        # Knit ankle sock bridging trouser cuff into shoe collar
        sock = make_cyl(f'sock_{side}', sock_m, 0.046 * k, 0.072 * k, loc=(lx, 0, z_ankle + 0.005 * k), seg=14)
        add_part(sock, leg_tag)

        # Sculpted rounded shoe upper (heel counter + arched vamp + plump rounded toe box)
        shoe_heel = make_sphere(
            f'shoe_heel_{side}', shoe_m, 1.0, (16, 12),
            loc=(lx, -0.006 * k, 0.058 * k),
            scale=(0.062 * k, 0.074 * k, 0.050 * k)
        )
        add_part(shoe_heel, leg_tag)
        shoe_vamp = make_sphere(
            f'shoe_vamp_{side}', shoe_m, 1.0, (16, 12),
            loc=(lx, -0.074 * k, 0.046 * k),
            scale=(0.060 * k, 0.084 * k, 0.039 * k)
        )
        add_part(shoe_vamp, leg_tag)

        # Fitted contoured rounded sole (NO boxy brick slab!) — lofted foot-shaped outsole + midsole welt
        sole_rings = [
            (0.002 * k, 0.062 * k, 0.114 * k, lx, -0.046 * k),
            (0.015 * k, 0.066 * k, 0.120 * k, lx, -0.046 * k),
            (0.026 * k, 0.064 * k, 0.116 * k, lx, -0.046 * k),
        ]
        sole_welt = make_loft(f'sole_welt_{side}', foxing_m, sole_rings, seg=20)
        add_part(sole_welt, leg_tag)

        # Subtle dark tread rim kissing the floor (grounded tactile outsole)
        tread = make_loft(f'tread_{side}', sole_m, [
            (0.000 * k, 0.058 * k, 0.108 * k, lx, -0.046 * k),
            (0.008 * k, 0.063 * k, 0.115 * k, lx, -0.046 * k),
        ], seg=20)
        add_part(tread, leg_tag)

        if is_sneaker:
            # Sneaker rubber toe cap + 3 crisp lace bars
            toecap = make_sphere(
                f'toecap_{side}', foxing_m, 1.0, (12, 8),
                loc=(lx, -0.132 * k, 0.036 * k),
                scale=(0.048 * k, 0.032 * k, 0.024 * k)
            )
            add_part(toecap, leg_tag)
            for li, ly in enumerate((-0.052, -0.074, -0.095)):
                lace = make_rbox(
                    f'lace_{side}_{li}', lace_m,
                    (0.054 * k, 0.010 * k, 0.008 * k),
                    loc=(lx, ly * k, (0.082 - li * 0.006) * k),
                    bevel=0.003 * k
                )
                add_part(lace, leg_tag)
        else:
            # Refined loafer/boot penny strap + subtle contoured heel lift
            strap = make_rbox(
                f'strap_{side}', foxing_m,
                (0.092 * k, 0.024 * k, 0.010 * k),
                loc=(lx, -0.066 * k, 0.078 * k),
                bevel=0.004 * k
            )
            add_part(strap, leg_tag)
            heel_pad = make_cyl(
                f'heel_{side}', sole_m, 0.052 * k, 0.014 * k,
                loc=(lx, 0.014 * k, 0.007 * k), seg=14
            )
            add_part(heel_pad, leg_tag)

    # 4. EXPRESSIVE HANDCRAFTED CLAY HEAD + CURVED UV FACE PATCH!
    ha = st.get('head_aspect', (1.0, 1.0, 1.0))
    hrx = 0.165 * k * h_mul * ha[0]
    hry = 0.160 * k * h_mul * ha[1]
    hrz = 0.172 * k * h_mul * ha[2]
    head_c = (0, 0, z_head)

    add_part(make_cyl('neck', skin_m, 0.064 * k, 0.14 * k, loc=(0, 0, z_neck + 0.04 * k), seg=14), 'head')
    # Plump clay head + soft lower cheeks
    add_part(make_sphere('skull', skin_m, 1.0, (24, 16), loc=head_c, scale=(hrx, hry, hrz)), 'head')
    add_part(make_sphere('cheeks_low', skin_m, 1.0, (20, 12),
                         loc=(0, -0.018 * k, z_head - 0.045 * k * h_mul),
                         scale=(hrx * 0.92, hry * 0.88, hrz * 0.65)), 'head')
    # Sculpted cute button/clay nose protruding gently from face!
    add_part(make_sphere('nose', nose_m, 1.0, (14, 10),
                         loc=(0, -hry * 1.04, z_head - 0.012 * k * h_mul),
                         scale=(0.026 * k * h_mul, 0.028 * k * h_mul, 0.024 * k * h_mul)), 'head')
    # Plump clay ears
    for sx in (-1, 1):
        add_part(make_sphere(f'ear_{sx}', skin_m, 1.0, (12, 10),
                             loc=(sx * hrx * 0.98, 0.008 * k, z_head - 0.008 * k),
                             scale=(0.028 * k * h_mul, 0.036 * k * h_mul, 0.044 * k * h_mul)), 'head')

    # Curved UV-mapped FacePatch (Three.js draws live hand-painted stop-motion eyes/brows/mouth here!)
    add_part(make_face_patch('face_patch', face_m, head_c, hrx, hry, hrz), 'head')

    # Expressive sculpted handlebar mustache (Master Chef Zhang!)
    if st.get('mustache'):
        must_m = make_mat('mustache', st['mustache'], 0.86)
        for sx in (-1, 1):
            add_part(make_sphere(f'must_{sx}', must_m, 1.0, (12, 8),
                                 loc=(0.046 * sx * k * h_mul, -hry * 1.03, z_head - 0.046 * k * h_mul),
                                 scale=(0.058 * k * h_mul, 0.026 * k * h_mul, 0.026 * k * h_mul),
                                 rot=(0, math.radians(16 * sx), 0)), 'head')

    # Big round clay-frame glasses (Student!)
    if st.get('glasses'):
        gl_m = make_mat('glasses', 0x2a2420, 0.40, 0.30)
        for sx in (-1, 1):
            bm = bmesh.new()
            segs = 18
            R = 0.042 * k * h_mul
            r = 0.006 * k * h_mul
            rings_t = []
            for i in range(segs):
                a = 2 * math.pi * i / segs
                ca, sa = math.cos(a), math.sin(a)
                ring = []
                for j in range(8):
                    b = 2 * math.pi * j / 8
                    rad = R + r * math.cos(b)
                    vx = sx * 0.058 * k * h_mul + rad * ca
                    vy = -hry * 1.06 + r * math.sin(b)
                    vz = z_head + 0.018 * k * h_mul + rad * sa
                    ring.append(bm.verts.new((vx, vy, vz)))
                rings_t.append(ring)
            for i in range(segs):
                ni = (i + 1) % segs
                for j in range(8):
                    nj = (j + 1) % 8
                    bm.faces.new((rings_t[i][j], rings_t[ni][j], rings_t[ni][nj], rings_t[i][nj]))
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            add_part(mesh_from_bm(f'g_ring_{sx}', bm, gl_m, smooth=True), 'head')
        add_part(make_rbox('g_br', gl_m, (0.038 * k, 0.012 * k, 0.010 * k),
                           loc=(0, -hry * 1.06, z_head + 0.022 * k * h_mul), bevel=0.002 * k), 'head')

    # Sculpted Volumetric Hair & Distinct Silhouettes!
    hs = st.get('hairstyle', 'short')
    hair_clumps = [
        ((0, 0.022 * k, z_head + 0.068 * k * h_mul), (hrx * 1.07, hry * 1.07, hrz * 0.70)),
        ((0, 0.056 * k, z_head + 0.005 * k), (hrx * 1.03, hry * 0.88, hrz * 0.84)),
    ]
    if hs != 'fade':
        hair_clumps += [
            ((-hrx * 0.92, -0.01 * k, z_head + 0.03 * k), (0.046 * k * h_mul, 0.072 * k * h_mul, 0.078 * k * h_mul)),
            ((hrx * 0.92, -0.01 * k, z_head + 0.03 * k), (0.046 * k * h_mul, 0.072 * k * h_mul, 0.078 * k * h_mul)),
        ]

    if hs == 'long_wavy':
        # Flowing wavy shoulder-length auburn locks (Blogger Chloe!)
        hair_clumps += [
            ((-hrx * 1.02, 0.02 * k, z_head - 0.08 * k), (0.064 * k * h_mul, 0.095 * k * h_mul, 0.145 * k * h_mul)),
            ((hrx * 1.02, 0.02 * k, z_head - 0.08 * k), (0.064 * k * h_mul, 0.095 * k * h_mul, 0.145 * k * h_mul)),
            ((0, 0.105 * k, z_head - 0.095 * k), (hrx * 1.12, 0.082 * k * h_mul, 0.155 * k * h_mul)),
            ((-hrx * 0.82, 0.095 * k, z_head - 0.175 * k), (0.062 * k * h_mul, 0.068 * k * h_mul, 0.082 * k * h_mul)),
            ((hrx * 0.82, 0.095 * k, z_head - 0.175 * k), (0.062 * k * h_mul, 0.068 * k * h_mul, 0.082 * k * h_mul)),
        ]
    elif hs == 'space_buns':
        # Playful twin Chinese space-buns + bangs + red hair ties (Student Mei!)
        hair_clumps += [
            ((0, -0.10 * k, z_head + 0.105 * k * h_mul), (hrx * 0.92, 0.055 * k * h_mul, 0.055 * k * h_mul)),
            ((-0.145 * k * h_mul, 0.015 * k, z_head + 0.165 * k * h_mul), (0.078 * k * h_mul, 0.074 * k * h_mul, 0.076 * k * h_mul)),
            ((0.145 * k * h_mul, 0.015 * k, z_head + 0.165 * k * h_mul), (0.078 * k * h_mul, 0.074 * k * h_mul, 0.076 * k * h_mul)),
        ]
        tie_m = make_mat('bun_tie', 0xa83226, 0.72)
        for sx in (-1, 1):
            add_part(make_cyl(f'buntie_{sx}', tie_m, 0.058 * k * h_mul, 0.022 * k,
                              loc=(sx * 0.125 * k * h_mul, 0.015 * k, z_head + 0.142 * k * h_mul),
                              rot=(0, sx * math.radians(-38), 0), seg=14), 'head')
    elif hs == 'jade_bun':
        # Neat high silver-grey chignon bun + emerald jade hairpin (Auntie Lin!)
        hair_clumps += [
            ((0, 0.125 * k * h_mul, z_head + 0.125 * k * h_mul), (0.092 * k * h_mul, 0.085 * k * h_mul, 0.088 * k * h_mul)),
            ((-0.075 * k, -0.085 * k, z_head + 0.115 * k * h_mul), (0.082 * k * h_mul, 0.055 * k * h_mul, 0.048 * k * h_mul)),
            ((0.075 * k, -0.085 * k, z_head + 0.115 * k * h_mul), (0.082 * k * h_mul, 0.055 * k * h_mul, 0.048 * k * h_mul)),
        ]
        jade_m = make_mat('jade_pin', 0x3b8c68, 0.24)
        add_part(make_cyl('jade_stick', jade_m, 0.008 * k, 0.24 * k * h_mul,
                          loc=(0.01 * k, 0.135 * k * h_mul, z_head + 0.135 * k * h_mul),
                          rot=(math.radians(12), math.radians(72), 0), seg=10), 'head')
        add_part(make_sphere('jade_bead', jade_m, 0.018 * k, (10, 8),
                             loc=(0.125 * k * h_mul, 0.135 * k * h_mul, z_head + 0.172 * k * h_mul)), 'head')
    elif hs == 'quiff':
        # Sleek lifted waiter quiff wave
        hair_clumps += [
            ((0.015 * k, -0.085 * k, z_head + 0.145 * k * h_mul), (0.115 * k * h_mul, 0.088 * k * h_mul, 0.068 * k * h_mul)),
            ((0.04 * k, -0.04 * k, z_head + 0.172 * k * h_mul), (0.085 * k * h_mul, 0.078 * k * h_mul, 0.052 * k * h_mul)),
        ]
    elif hs == 'parted':
        hair_clumps += [
            ((-0.04 * k, -0.092 * k, z_head + 0.125 * k * h_mul), (0.115 * k * h_mul, 0.062 * k * h_mul, 0.055 * k * h_mul)),
            ((0.09 * k, -0.070 * k, z_head + 0.145 * k * h_mul), (0.045 * k * h_mul, 0.045 * k * h_mul, 0.045 * k * h_mul)),
        ]

    for i, (loc, sca) in enumerate(hair_clumps):
        add_part(make_sphere(f'hair_{i}', hair_m, 1.0, (14, 10), loc=loc, scale=sca), 'head')

    # Jaunty puffed Chef Toque Hat (tilted subtly via ring centers so it stays welded to the head!)
    if st.get('chef_hat'):
        hat_m = make_mat('chef_hat', 0xf6f0e4, 0.88)
        band = make_loft('hat_band', hat_m, [
            (z_head + 0.09 * k * h_mul, hrx * 0.96, hry * 0.96, 0.0, 0.0),
            (z_head + 0.19 * k * h_mul, hrx * 1.03, hry * 1.03, 0.008 * k, 0.006 * k),
            (z_head + 0.31 * k * h_mul, hrx * 1.28, hry * 1.26, 0.020 * k, 0.014 * k),
            (z_head + 0.40 * k * h_mul, hrx * 1.08, hry * 1.06, 0.026 * k, 0.018 * k),
            (z_head + 0.44 * k * h_mul, hrx * 0.42, hry * 0.42, 0.028 * k, 0.020 * k),
        ], seg=22)
        add_subsurf(band, 1)
        add_part(band, 'head')

    # Chic Parisian/NYC Blogger Beret!
    if st.get('beret'):
        br_m = make_mat('beret', st['beret'], 0.88)
        beret = make_sphere('beret', br_m, 1.0, (18, 12),
                            loc=(0.03 * k, 0.015 * k, z_head + 0.175 * k * h_mul),
                            scale=(hrx * 1.18, hry * 1.15, 0.068 * k * h_mul),
                            rot=(math.radians(8), math.radians(-14), 0))
        add_part(beret, 'head')
        add_part(make_cyl('beret_stem', br_m, 0.012 * k, 0.035 * k,
                          loc=(0.04 * k, 0.02 * k, z_head + 0.245 * k * h_mul), seg=8), 'head')

    # Courier Baseball Cap (worn backwards for unmistakable silhouette!)
    if st.get('cap'):
        cap_m = make_mat('cap', st['cap'], 0.84)
        add_part(make_sphere('cap_d', cap_m, 1.0, (16, 10),
                             loc=(0, 0.01 * k, z_head + 0.115 * k * h_mul),
                             scale=(hrx * 1.08, hry * 1.10, hrz * 0.62)), 'head')
        brim_y = hry * 1.08 if st.get('cap_backwards') else -hry * 1.08
        brim_rot = math.radians(-8) if st.get('cap_backwards') else math.radians(8)
        add_part(make_rbox('cap_brim', cap_m, (0.20 * k * h_mul, 0.14 * k * h_mul, 0.018 * k),
                           loc=(0, brim_y, z_head + 0.112 * k * h_mul),
                           bevel=0.008 * k, rot=(brim_rot, 0, 0)), 'head')

    # Energetic Sous-Chef Apprentice Cloth Headband + Back Knot Tails (Xiao-Bao!)
    if st.get('headband'):
        hb_m = make_mat('headband', st['headband'], 0.86)
        hb_band = make_loft('headband_band', hb_m, [
            (z_head + 0.068 * k * h_mul, hrx * 1.07, hry * 1.07),
            (z_head + 0.116 * k * h_mul, hrx * 1.06, hry * 1.06),
        ], seg=24)
        add_part(hb_band, 'head')
        add_part(make_sphere('hb_knot', hb_m, 0.032 * k * h_mul, (10, 8),
                             loc=(0, hry * 1.09, z_head + 0.092 * k * h_mul)), 'head')
        for sx in (-1, 1):
            add_part(make_rbox(f'hb_tail_{sx}', hb_m, (0.024 * k, 0.016 * k, 0.088 * k),
                               loc=(sx * 0.030 * k, hry * 1.13, z_head + 0.056 * k * h_mul),
                               bevel=0.005 * k, rot=(math.radians(24), sx * math.radians(16), 0)), 'head')

    # --- Bake all modifiers & world transforms into vertices ---
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    baked = []
    for obj, tag in tagged_objs:
        if obj.modifiers:
            ev = obj.evaluated_get(dg)
            me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
            obj.modifiers.clear()
            old = obj.data
            obj.data = me
            bpy.data.meshes.remove(old)
        mw = obj.matrix_world.copy()
        obj.data.transform(mw)
        obj.location = (0, 0, 0)
        obj.rotation_euler = (0, 0, 0)
        obj.scale = (1, 1, 1)
        # Ensure every mesh has a UVMap layer before joining so FacePatch UVs are preserved 100%!
        if not obj.data.uv_layers:
            obj.data.uv_layers.new(name='UVMap')
        baked.append((obj, tag))

    # --- Create TRUE Blender Armature with 11 clean bones ---
    arm_data = bpy.data.armatures.new('Rig')
    arm_obj = bpy.data.objects.new('Armature', arm_data)
    link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='EDIT')

    def add_bone(bname, head_pt, tail_pt, parent_bone=None):
        b = arm_data.edit_bones.new(bname)
        b.head = Vector(head_pt)
        b.tail = Vector(tail_pt)
        if parent_bone is not None:
            b.parent = parent_bone
        return b

    b_hips = add_bone('hips', (0, 0, z_hip), (0, 0, z_waist))
    b_spine = add_bone('spine', (0, 0, z_waist), (0, 0, z_neck), b_hips)
    b_head = add_bone('head', (0, 0, z_neck), (0, 0, z_head + hrz), b_spine)

    b_ua_L = add_bone('upper_arm_L', (sh_x, 0, z_sh), (el_x, 0, z_elbow), b_spine)
    b_la_L = add_bone('lower_arm_L', (el_x, 0, z_elbow), (hand_x, 0, z_hand), b_ua_L)

    b_ua_R = add_bone('upper_arm_R', (-sh_x, 0, z_sh), (-el_x, 0, z_elbow), b_spine)
    b_la_R = add_bone('lower_arm_R', (-el_x, 0, z_elbow), (-hand_x, 0, z_hand), b_ua_R)

    b_th_L = add_bone('thigh_L', (leg_x, 0, z_hip), (leg_x, 0, z_knee), b_hips)
    b_sh_L = add_bone('shin_L', (leg_x, 0, z_knee), (leg_x, 0, 0.02 * k), b_th_L)

    b_th_R = add_bone('thigh_R', (-leg_x, 0, z_hip), (-leg_x, 0, z_knee), b_hips)
    b_sh_R = add_bone('shin_R', (-leg_x, 0, z_knee), (-leg_x, 0, 0.02 * k), b_th_R)

    bpy.ops.object.mode_set(mode='OBJECT')

    # --- Assign SMOOTH analytical bone weights to each part BEFORE joining ---
    bone_names = [
        'hips', 'spine', 'head',
        'upper_arm_L', 'lower_arm_L', 'upper_arm_R', 'lower_arm_R',
        'thigh_L', 'shin_L', 'thigh_R', 'shin_R'
    ]

    for obj, tag in baked:
        vgroups = {bn: obj.vertex_groups.new(name=bn) for bn in bone_names}
        for v in obj.data.vertices:
            z = v.co.z
            if tag == 'head':
                vgroups['head'].add([v.index], 1.0, 'REPLACE')
            elif tag == 'hand_R':
                vgroups['lower_arm_R'].add([v.index], 1.0, 'REPLACE')
            elif tag == 'body':
                # Smooth bend between hips and spine around waist!
                w_sp = smoothstep(z_hip - 0.04 * k, z_waist + 0.10 * k, z)
                vgroups['spine'].add([v.index], w_sp, 'REPLACE')
                vgroups['hips'].add([v.index], 1.0 - w_sp, 'REPLACE')
            elif tag == 'arm_L' or tag == 'arm_R':
                suf = 'L' if tag == 'arm_L' else 'R'
                # Smooth blend from spine at inner shoulder -> upper_arm -> lower_arm at elbow!
                w_low = 1.0 - smoothstep(z_elbow - 0.06 * k, z_elbow + 0.06 * k, z)
                w_up = 1.0 - w_low
                # Subtle shoulder blend into spine for continuous clay crease
                ax = abs(v.co.x)
                w_sh_spine = 1.0 - smoothstep(sh_x * 0.72, sh_x * 0.96, ax)
                vgroups['spine'].add([v.index], w_up * w_sh_spine, 'REPLACE')
                vgroups[f'upper_arm_{suf}'].add([v.index], w_up * (1.0 - w_sh_spine), 'REPLACE')
                vgroups[f'lower_arm_{suf}'].add([v.index], w_low, 'REPLACE')
            elif tag == 'leg_L' or tag == 'leg_R':
                suf = 'L' if tag == 'leg_L' else 'R'
                # Smooth blend at hip (hips -> thigh) and knee (thigh -> shin)!
                w_shin = 1.0 - smoothstep(z_knee - 0.06 * k, z_knee + 0.06 * k, z)
                w_hips = smoothstep(z_hip - 0.04 * k, z_hip + 0.06 * k, z)
                w_thigh = max(0.0, 1.0 - w_shin - w_hips)
                vgroups['hips'].add([v.index], w_hips, 'REPLACE')
                vgroups[f'thigh_{suf}'].add([v.index], w_thigh, 'REPLACE')
                vgroups[f'shin_{suf}'].add([v.index], w_shin, 'REPLACE')

    # --- Join all character parts into ONE seamless multi-material SkinnedMesh! ---
    bpy.ops.object.select_all(action='DESELECT')
    all_meshes = [o for o, _ in baked]
    for m in all_meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = all_meshes[0]
    bpy.ops.object.join()
    hero_mesh = all_meshes[0]
    hero_mesh.name = f'Char_{name}'

    # Bind SkinnedMesh to Armature!
    hero_mesh.parent = arm_obj
    mod = hero_mesh.modifiers.new('Armature', 'ARMATURE')
    mod.object = arm_obj

    out_path = os.path.join(OUT_DIR, f'{name}.glb')
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_yup=True,
        export_apply=False,
        export_skins=True,
        export_materials='EXPORT',
        export_normals=True,
        export_texcoords=True,
    )
    print(f'Exported skinned stop-motion {out_path} ({os.path.getsize(out_path) // 1024} KB)')


for char_name, spec in CHARACTERS.items():
    build_character(char_name, spec)

print('All 7 stop-motion Armature-skinned Blender characters generated successfully!')
