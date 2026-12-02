"""Builds 8 refined semi-realistic Miniature Diorama Figurine characters with Armature skinning & baked vertex AO.

Aesthetic direction:
  Hand-painted 1:35 Architectural Miniature / Collectible Matte-Resin Figurine (zero chibi ball-heads!).
  - Refined 1:5.5 human proportions with distinct, believable NYC neighborhood silhouettes
    (stout Master Chef Zhang, nimble apprentice Sous-Chef Xiao-Bao, sleek Waiter Ming,
    athletic Courier Marcus, stylish foodie Chloe, broad-shouldered Wall Street David,
    casual college student Mei, warm elder Auntie Lin).
  - Anatomically lofted jawline/chin/brow/nose head (zero round cartoon spheres!).
  - Layered, strand-fluted lofted hair & tailored garment drapery ripples.
  - Per-vertex baked studio Ambient Occlusion + crevice shading (COLOR_0) so neck, collar,
    waist, armpit & cloth folds have silky hand-painted depth instead of raw 3D primitive shading.
  - Curved UV-mapped FacePatch (material 'mat_face') hugging the sculpted facial contour for
    subtle, refined hand-painted Three.js facial expressions.

Run:
  blender --background --python tools/blender/build_characters.py
"""
import bpy
import bmesh
import math
import os
from mathutils import Vector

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


def make_rbox(name, material, size, loc=(0, 0, 0), bevel=0.015, rot=(0, 0, 0)):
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


def make_loft(name, material, rings, seg=24, cap=True, smooth=True, ripple_amp=0.0, ripple_freq=6):
    """rings: [(z, rx, ry, cx=0, cy=0), ...] with optional subtle cloth/hair fluting."""
    bm = bmesh.new()
    loops = []
    n_rings = len(rings)
    for r_idx, ring in enumerate(rings):
        z, rx, ry = ring[0], ring[1], ring[2]
        cx = ring[3] if len(ring) > 3 else 0.0
        cy = ring[4] if len(ring) > 4 else 0.0
        # Fade ripples smoothly at very top/bottom ends
        end_fade = math.sin(math.pi * (r_idx / max(1, n_rings - 1))) if n_rings > 2 else 1.0
        loop = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            mod = 1.0 + ripple_amp * end_fade * math.cos(ripple_freq * a + r_idx * 0.35)
            loop.append(bm.verts.new((cx + rx * mod * math.cos(a), cy + ry * mod * math.sin(a), z)))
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


def make_sculpted_head(name, material, z_head, hrx, hry, hrz, jaw_sharp=1.0):
    """Anatomically sculpted miniature head with defined chin, jawline, cheekbones & cranium."""
    bm = bmesh.new()
    seg = 28
    # (dz_frac, rx_scale, ry_front, ry_back, cy_shift, jaw_pinch)
    profile = [
        (-1.02, 0.24, 0.26, 0.20, -0.04, 0.22),  # Chin tip
        (-0.84, 0.56 * jaw_sharp, 0.68, 0.52, -0.05, 0.16),  # Chin & lower jaw
        (-0.62, 0.80 * jaw_sharp, 0.86, 0.72, -0.02, 0.10),  # Jaw corner
        (-0.34, 0.94, 0.96, 0.88, 0.00, 0.04),   # Lower cheek
        (-0.06, 1.00, 1.00, 0.96, 0.01, 0.02),   # Cheekbones
        (0.18, 0.97, 0.98, 1.02, 0.02, 0.00),    # Brow / temple
        (0.46, 0.98, 0.96, 1.05, 0.04, 0.00),    # Forehead / cranium mid
        (0.72, 0.86, 0.84, 0.94, 0.04, 0.00),    # Upper cranium
        (0.90, 0.60, 0.58, 0.64, 0.03, 0.00),    # Crown
        (1.00, 0.24, 0.24, 0.26, 0.02, 0.00),    # Top cap
    ]
    loops = []
    for dz, srx, ry_f, ry_b, cy_s, pinch in profile:
        z = z_head + dz * hrz
        loop = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            ca = math.cos(a)
            sa = math.sin(a)
            # Front is -Y (sa < 0), back is +Y (sa > 0)
            ry_use = ry_f if sa < 0 else ry_b
            # Gentle chin/jaw taper toward front center (-Y)
            front_w = max(0.0, -sa)
            x_taper = 1.0 - pinch * front_w * front_w
            vx = hrx * srx * x_taper * ca
            vy = hry * ry_use * sa + cy_s * hry
            loop.append(bm.verts.new((vx, vy, z)))
        loops.append(loop)

    for a, b in zip(loops, loops[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(loops[0])))
    bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_from_bm(name, bm, material, smooth=True)


def make_sculpted_nose(name, material, z_head, hry, hrz, k):
    """Refined sculpted nose bridge + nasal tip (zero round clown-ball nose!)."""
    rings = [
        (z_head - 0.24 * hrz, 0.011 * k, 0.010 * k, 0, -hry * 0.96),
        (z_head - 0.16 * hrz, 0.015 * k, 0.020 * k, 0, -hry * 1.04),
        (z_head - 0.06 * hrz, 0.012 * k, 0.018 * k, 0, -hry * 1.01),
        (z_head + 0.08 * hrz, 0.009 * k, 0.012 * k, 0, -hry * 0.97),
        (z_head + 0.16 * hrz, 0.006 * k, 0.008 * k, 0, -hry * 0.93),
    ]
    return make_loft(name, material, rings, seg=12)


def make_sculpted_face_patch(name, material, z_head, hrx, hry, hrz, jaw_sharp=1.0):
    """Curved UV-mapped face patch conforming cleanly to the sculpted realistic head."""
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new('UVMap')
    u_steps = 14
    v_steps = 12
    grid = []
    for iv in range(v_steps + 1):
        v_t = iv / v_steps
        # Cover chin (-0.64*hrz) to brow/forehead (+0.44*hrz)
        dz = -0.62 + 1.06 * v_t
        # Approximate head radius at elevation dz to hug tightly without clipping
        elev = max(-0.92, min(0.92, dz))
        lat_scale = math.sqrt(max(0.18, 1.0 - elev * elev * 0.82))
        jaw_narrow = 1.0 - (0.14 * (1.0 - smoothstep(-0.62, -0.10, dz)))
        row = []
        for iu in range(u_steps + 1):
            u_t = iu / u_steps
            theta = math.radians(-48 + 96 * u_t)
            px = math.sin(theta) * hrx * lat_scale * jaw_narrow * (0.97 + 0.03 * jaw_sharp) * 1.045
            py = -math.cos(theta) * hry * lat_scale * 1.045 + 0.005 * hry
            pz = z_head + dz * hrz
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


def bake_figurine_vertex_ao(mesh_obj, height, z_neck, z_waist, z_hip):
    """Bakes soft studio ambient occlusion + crevice darkening + warm top light into COLOR_0."""
    me = mesh_obj.data
    col_attr = me.color_attributes.new(name='Col', type='BYTE_COLOR', domain='CORNER')
    face_mat_idx = -1
    for i, m in enumerate(me.materials):
        if m and m.name.startswith('mat_face'):
            face_mat_idx = i

    for poly in me.polygons:
        is_face = (poly.material_index == face_mat_idx)
        for loop_idx in poly.loop_indices:
            if is_face:
                col_attr.data[loop_idx].color = (1.0, 1.0, 1.0, 1.0)
                continue
            v = me.vertices[me.loops[loop_idx].vertex_index]
            co = v.co
            n = v.normal

            # 1. Soft studio top-key / warm bounce shading from surface normal
            top_light = 0.86 + 0.16 * max(-0.6, n.z)
            # 2. Gentle vertical grounding gradient (richer near shoes, airy near shoulders/head)
            z_norm = max(0.0, min(1.0, co.z / max(0.5, height)))
            vert_grad = 0.86 + 0.16 * smoothstep(0.0, 0.85, z_norm)
            # 3. Natural anatomical crevice AO: under-chin/neck, waist seam, inner thighs/armpits!
            ao = 1.0
            # Neck / under-chin shadow
            if abs(co.z - z_neck) < 0.085 and abs(co.x) < 0.09:
                ao *= 0.82
            # Waist / belt crevice
            if abs(co.z - z_waist) < 0.045:
                ao *= 0.90
            # Inner thigh / hip shadow
            if co.z < z_hip and co.z > z_hip - 0.16 and abs(co.x) < 0.06:
                ao *= 0.80
            # Under-armpit cavity
            if abs(co.z - (z_neck - 0.14)) < 0.09 and 0.11 < abs(co.x) < 0.21 and n.z < -0.15:
                ao *= 0.80

            val = max(0.58, min(1.06, top_light * vert_grad * ao))
            # Subtle warm highlights & cool-walnut shadows for hand-painted resin feel!
            r = min(1.0, val * 1.01)
            g = min(1.0, val * 0.995)
            b = min(1.0, val * 0.97 + (1.0 - ao) * 0.03)
            col_attr.data[loop_idx].color = (r, g, b, 1.0)


# 8 Refined Semi-Realistic NYC Neighborhood Personalities (including live 3D Sous-Chef!)
CHARACTERS = {
    'chef': dict(
        # Warm, seasoned Master Chef Zhang — broad chest, double-breasted coat, green apron, mustache & toque
        height=1.68,
        belly=1.22,
        shoulder=1.14,
        head_scale=1.04,
        jaw_sharp=1.08,
        skin=0xe2ae87,
        nose_col=0xd89e76,
        hair=0x2e2927,
        top=0xf1eadc,
        inner=0xf1eadc,
        pants=0x2c323a,
        shoe=0x261f1b,
        apron=0x2e5041,
        neckerchief=0xa43428,
        chef_hat=True,
        double_breasted=True,
        mustache=0x38322f,
        hairstyle='short_neat',
        spatula=True,
    ),
    'sous_chef': dict(
        # Energetic young Kitchen Apprentice Xiao-Bao — slim build, olive bandana, rolled sleeves & striped apron!
        height=1.64,
        belly=0.88,
        shoulder=0.96,
        head_scale=0.98,
        jaw_sharp=0.96,
        skin=0xebc09a,
        nose_col=0xe0ae86,
        hair=0x231d1a,
        top=0xe9e1d2,
        inner=0xe9e1d2,
        pants=0x343b45,
        shoe=0xebe4d8,
        apron=0x8d3d2f,
        bandana=0x3f6b54,
        rolled_sleeves=True,
        sneaker=True,
        hairstyle='short_messy',
    ),
    'waiter': dict(
        # Tall, poised Waiter Ming — crisp shirt, burgundy bistro vest, slim apron, neat side-swept hair
        height=1.75,
        belly=0.86,
        shoulder=0.96,
        head_scale=0.96,
        jaw_sharp=0.95,
        skin=0xecc29e,
        nose_col=0xe0af88,
        hair=0x36261d,
        top=0xf3ece0,
        inner=0xf3ece0,
        vest=0x7a2b28,
        pants=0x2a2e35,
        shoe=0x2a1f18,
        apron=0x272a30,
        bowtie=0x242020,
        rolled_sleeves=True,
        hairstyle='quiff',
    ),
    'courier': dict(
        # Athletic NYC Delivery Rider Marcus — warm dark skin, sporty slate windbreaker, backward cap & sneakers
        height=1.74,
        belly=0.96,
        shoulder=1.10,
        head_scale=0.98,
        jaw_sharp=1.04,
        skin=0x7c5038,
        nose_col=0x6f452f,
        hair=0x1b1614,
        top=0x304a60,
        inner=0xe5ddd0,
        pants=0x343842,
        shoe=0xeee7dc,
        cap=0x2b5a44,
        cap_backwards=True,
        windbreaker_stripe=0xe2a83c,
        delivery_bag=0xd27e28,
        sneaker=True,
        hairstyle='fade',
    ),
    'customer_a': dict(
        # Stylish NYC food blogger Chloe — slender figure, tailored camel knit, pleated burgundy midi skirt, beret & handbag
        height=1.62,
        belly=0.84,
        shoulder=0.86,
        head_scale=0.96,
        jaw_sharp=0.88,
        skin=0xf2cfb3,
        nose_col=0xe8bc9e,
        hair=0x7a3a21,
        top=0xe0c8a0,
        inner=0xf5efe2,
        pants=0x302b30,
        skirt=0x52313c,
        shoe=0x5e3426,
        scarf=0xa6392c,
        beret=0x902d28,
        handbag=0x5e3422,
        hairstyle='long_wavy',
    ),
    'customer_b': dict(
        # Tall Wall Street analyst David — broad tailored navy blazer, crisp white shirt, red tie & leather briefcase
        height=1.78,
        belly=0.98,
        shoulder=1.14,
        head_scale=0.96,
        jaw_sharp=1.06,
        skin=0xe4b894,
        nose_col=0xd7a581,
        hair=0x2a231f,
        top=0x2e3f54,
        inner=0xf2ede3,
        pants=0x373c46,
        shoe=0x281e19,
        blazer=True,
        tie=0xb0362a,
        satchel=0x6e4126,
        hairstyle='parted',
    ),
    'customer_c': dict(
        # NYU student Mei — warm ochre oversized cardigan/hoodie, jeans, sneakers, glasses & twin low buns
        height=1.60,
        belly=0.92,
        shoulder=0.90,
        head_scale=0.98,
        jaw_sharp=0.90,
        skin=0xf0c9a5,
        nose_col=0xe4b68e,
        hair=0x221b18,
        top=0xc68e38,
        inner=0xf0eadc,
        pants=0x3a4c62,
        shoe=0xeee8dc,
        hood=True,
        kangaroo_pocket=True,
        glasses=True,
        sneaker=True,
        hairstyle='space_buns',
    ),
    'customer_d': dict(
        # Neighborhood elder Auntie Lin — graceful posture, silver chignon + emerald jade hairpin, quilted crimson Tang vest
        height=1.58,
        belly=1.06,
        shoulder=0.94,
        head_scale=0.98,
        jaw_sharp=0.96,
        skin=0xddb08a,
        nose_col=0xd09e78,
        hair=0xb4afa7,
        top=0xe7ddc8,
        inner=0xe7ddc8,
        tang_vest=0x98382c,
        pants=0x3c3935,
        shoe=0x382b24,
        hairstyle='jade_bun',
    ),
}


def build_character(name, st):
    reset_scene()
    k = st['height'] / 1.68
    b_mul = st['belly']
    s_mul = st['shoulder']
    h_mul = st['head_scale']
    jaw_s = st.get('jaw_sharp', 1.0)

    # Refined realistic multi-zone PBR materials (NOT uniform shiny plastic!)
    skin_m = make_mat('fig_skin', st['skin'], rough=0.62)
    nose_m = make_mat('fig_nose', st['nose_col'], rough=0.60)
    hair_m = make_mat('fig_hair', st['hair'], rough=0.46)
    top_m = make_mat('fabric_top', st['top'], rough=0.86)
    inner_m = make_mat('cotton_inner', st['inner'], rough=0.84)
    pants_m = make_mat('fabric_pants', st['pants'], rough=0.88)
    shoe_m = make_mat('leather_shoe', st['shoe'], rough=0.40)
    sole_m = make_mat('rubber_sole', 0x24201e, rough=0.88)
    face_m = make_mat('mat_face', 0xffffff, rough=0.62, alpha=0.01)

    # True 1:5.5 Semi-Realistic Figurine Anatomical Landmarks
    z_ankle = 0.085 * k
    z_knee = 0.445 * k
    z_hip = 0.805 * k
    z_waist = 0.965 * k
    z_chest = 1.185 * k
    z_sh = 1.315 * k
    z_neck = 1.385 * k
    z_head = 1.545 * k

    leg_x = 0.084 * k * (0.94 + 0.08 * b_mul)
    sh_x = 0.184 * k * s_mul
    el_x = 0.210 * k * s_mul
    hand_x = 0.214 * k * s_mul
    z_elbow = 1.045 * k
    z_hand = 0.805 * k

    tagged_objs = []

    def add_part(obj, tag):
        tagged_objs.append((obj, tag))
        return obj

    # 1. TAILORED ANATOMICAL TORSO (sloped shoulders, defined chest, tapered waist, natural hips)
    torso_rings = [
        (0.74 * k, 0.132 * k * b_mul, 0.098 * k * b_mul, 0, 0),
        (0.84 * k, 0.146 * k * b_mul, 0.108 * k * b_mul, 0, -0.010 * k * (b_mul - 1.0)),
        (0.96 * k, 0.134 * k * b_mul, 0.104 * k * b_mul, 0, -0.020 * k * (b_mul - 1.0)),
        (1.12 * k, 0.156 * k * s_mul, 0.114 * k * (0.55 + 0.45 * b_mul), 0, -0.008 * k),
        (1.26 * k, 0.168 * k * s_mul, 0.102 * k * s_mul, 0, 0),
        (1.34 * k, 0.118 * k * s_mul, 0.078 * k * s_mul, 0, 0),
        (1.39 * k, 0.056 * k, 0.054 * k, 0, 0),
    ]
    torso = make_loft('torso', top_m, torso_rings, seg=28, ripple_amp=0.015, ripple_freq=6)
    add_subsurf(torso, 1)
    add_part(torso, 'body')

    # Refined shirt collar & leather waist belt
    collar = make_loft('collar', inner_m, [
        (1.35 * k, 0.074 * k, 0.070 * k),
        (1.41 * k, 0.062 * k, 0.060 * k),
    ], seg=20)
    add_part(collar, 'body')

    if not st.get('skirt') and not st.get('apron'):
        belt_m = make_mat('leather_belt', 0x3b281c, rough=0.42)
        buckle_m = make_mat('brass_buckle', 0xc99c4a, rough=0.30, metal=0.78)
        belt = make_loft('belt', belt_m, [
            (0.87 * k, 0.144 * k * b_mul, 0.110 * k * b_mul),
            (0.91 * k, 0.142 * k * b_mul, 0.109 * k * b_mul),
        ], seg=24)
        add_part(belt, 'body')
        add_part(make_rbox('buckle', buckle_m, (0.036 * k, 0.016 * k, 0.032 * k),
                           loc=(0, -0.112 * k * b_mul, 0.89 * k), bevel=0.004 * k), 'body')

    # Outfit details
    if st.get('vest'):
        vest_m = make_mat('waiter_vest', st['vest'], 0.80)
        vest = make_loft('vest', vest_m, [
            (0.86 * k, 0.149 * k * b_mul, 0.113 * k * b_mul),
            (1.02 * k, 0.146 * k * b_mul, 0.112 * k * b_mul),
            (1.22 * k, 0.164 * k * s_mul, 0.112 * k * s_mul),
            (1.31 * k, 0.132 * k * s_mul, 0.092 * k * s_mul),
        ], seg=24)
        add_part(vest, 'body')
        add_part(make_rbox('vest_v', inner_m, (0.082 * k, 0.034 * k, 0.24 * k),
                           loc=(0, -0.102 * k * b_mul, 1.24 * k), bevel=0.008 * k), 'body')
        vbtn_m = make_mat('gold_btn', 0xd6a952, 0.34, 0.72)
        for bz in (0.94, 1.03, 1.12):
            add_part(make_sphere('vbtn', vbtn_m, 0.009 * k, (8, 6),
                                 loc=(0, -0.116 * k * b_mul, bz * k)), 'body')

    if st.get('tang_vest'):
        tv_m = make_mat('tang_vest', st['tang_vest'], 0.82)
        trim_m = make_mat('tang_gold', 0xd8a84f, 0.40, 0.55)
        tv = make_loft('tang_vest', tv_m, [
            (0.74 * k, 0.154 * k * b_mul, 0.118 * k * b_mul),
            (0.96 * k, 0.150 * k * b_mul, 0.118 * k * b_mul),
            (1.18 * k, 0.165 * k * s_mul, 0.118 * k * s_mul),
            (1.33 * k, 0.128 * k * s_mul, 0.092 * k * s_mul),
        ], seg=24, ripple_amp=0.012, ripple_freq=8)
        add_part(tv, 'body')
        mcol = make_loft('mandarin_col', tv_m, [
            (1.33 * k, 0.082 * k, 0.076 * k),
            (1.41 * k, 0.074 * k, 0.068 * k),
        ], seg=20)
        add_part(mcol, 'body')
        for bz in (0.92, 1.04, 1.16, 1.28):
            add_part(make_rbox('frog', trim_m, (0.062 * k, 0.018 * k, 0.012 * k),
                               loc=(0, -0.122 * k * b_mul, bz * k), bevel=0.004 * k), 'body')

    if st.get('skirt'):
        sk_m = make_mat('midi_skirt', st['skirt'], 0.84)
        sk = make_loft('skirt', sk_m, [
            (0.36 * k, 0.215 * k, 0.175 * k),
            (0.56 * k, 0.182 * k, 0.146 * k),
            (0.76 * k, 0.152 * k * b_mul, 0.120 * k * b_mul),
            (0.93 * k, 0.138 * k * b_mul, 0.106 * k * b_mul),
        ], seg=30, ripple_amp=0.032, ripple_freq=10)
        add_subsurf(sk, 1)
        add_part(sk, 'skirt')

    if st.get('windbreaker_stripe'):
        ws_m = make_mat('wb_stripe', st['windbreaker_stripe'], 0.68)
        ws = make_loft('wb_band', ws_m, [
            (1.06 * k, 0.162 * k * s_mul, 0.120 * k * b_mul),
            (1.14 * k, 0.164 * k * s_mul, 0.118 * k * b_mul),
        ], seg=24)
        add_part(ws, 'body')

    if st.get('kangaroo_pocket'):
        pk_m = make_mat('hoodie_pocket', st['top'], 0.90)
        add_part(make_rbox('pocket', pk_m, (0.18 * k, 0.036 * k, 0.12 * k),
                           loc=(0, -0.114 * k * b_mul, 0.91 * k), bevel=0.014 * k), 'body')

    if st.get('handbag'):
        hb_m = make_mat('handbag', st['handbag'], 0.45)
        clasp_m = make_mat('hb_gold', 0xd6a646, 0.28, 0.82)
        add_part(make_rbox('handbag', hb_m, (0.068 * k, 0.16 * k, 0.13 * k),
                           loc=(-0.195 * k, -0.02 * k, 0.78 * k), bevel=0.014 * k), 'body')
        add_part(make_sphere('hb_clasp', clasp_m, 0.011 * k, (8, 6),
                             loc=(-0.230 * k, -0.02 * k, 0.80 * k)), 'body')

    if st.get('double_breasted'):
        btn_m = make_mat('wood_btn', 0x3a2c24, 0.58)
        for bx in (-0.046, 0.046):
            for bz in (0.98, 1.08, 1.18, 1.27):
                by = -0.115 * k * b_mul - 0.008 * k * (b_mul - 1.0)
                add_part(make_sphere('btn', btn_m, 0.010 * k, (10, 8), loc=(bx * k, by, bz * k)), 'body')

    if st.get('neckerchief'):
        nc_m = make_mat('neckerchief', st['neckerchief'], 0.84)
        nc = make_loft('nc', nc_m, [
            (1.33 * k, 0.092 * k, 0.084 * k),
            (1.40 * k, 0.072 * k, 0.066 * k),
        ], seg=20)
        add_part(nc, 'body')
        add_part(make_rbox('nc_knot', nc_m, (0.048 * k, 0.024 * k, 0.075 * k),
                           loc=(0, -0.092 * k, 1.31 * k), bevel=0.008 * k), 'body')

    if st.get('bowtie'):
        bt_m = make_mat('bowtie', st['bowtie'], 0.74)
        for sx in (-1, 1):
            add_part(make_rbox(f'bt_w_{sx}', bt_m, (0.036 * k, 0.014 * k, 0.024 * k),
                               loc=(0.026 * sx * k, -0.082 * k, 1.35 * k), bevel=0.005 * k,
                               rot=(0, sx * math.radians(10), 0)), 'body')
        add_part(make_rbox('bt_c', bt_m, (0.016 * k, 0.018 * k, 0.018 * k),
                           loc=(0, -0.086 * k, 1.35 * k), bevel=0.004 * k), 'body')

    if st.get('apron'):
        ap_m = make_mat('apron', st['apron'], 0.86)
        ap_band = make_loft('ap_band', ap_m, [
            (0.88 * k, 0.148 * k * b_mul, 0.114 * k * b_mul, 0, -0.014 * k * (b_mul - 1.0)),
            (0.95 * k, 0.146 * k * b_mul, 0.112 * k * b_mul, 0, -0.016 * k * (b_mul - 1.0)),
        ], seg=24)
        add_part(ap_band, 'body')
        # Tapered cloth apron front panel with subtle drape
        ap_panel = make_loft('ap_panel', ap_m, [
            (0.46 * k, 0.155 * k * b_mul, 0.116 * k * b_mul, 0, -0.022 * k),
            (0.70 * k, 0.152 * k * b_mul, 0.115 * k * b_mul, 0, -0.018 * k),
            (0.90 * k, 0.148 * k * b_mul, 0.114 * k * b_mul, 0, -0.014 * k),
        ], seg=24, ripple_amp=0.022, ripple_freq=8)
        add_part(ap_panel, 'body')

    if st.get('blazer'):
        add_part(make_rbox('inner_sh', inner_m, (0.095 * k, 0.032 * k, 0.34 * k),
                           loc=(0, -0.104 * k * b_mul, 1.16 * k), bevel=0.008 * k), 'body')
        lap_m = make_mat('blazer_lapel', st['top'], 0.78)
        for sx in (-1, 1):
            add_part(make_rbox(f'lapel_{sx}', lap_m, (0.042 * k, 0.022 * k, 0.28 * k),
                               loc=(sx * 0.062 * k, -0.114 * k * b_mul, 1.19 * k),
                               bevel=0.006 * k, rot=(0, sx * math.radians(12), 0)), 'body')

    if st.get('tie'):
        tie_m = make_mat('tie', st['tie'], 0.72)
        add_part(make_rbox('tie', tie_m, (0.034 * k, 0.018 * k, 0.28 * k),
                           loc=(0.006 * k, -0.118 * k * b_mul, 1.16 * k), bevel=0.005 * k,
                           rot=(0, math.radians(-5), 0)), 'body')

    if st.get('scarf'):
        sc_m = make_mat('scarf', st['scarf'], 0.90)
        sc = make_loft('scarf', sc_m, [
            (1.30 * k, 0.102 * k, 0.094 * k),
            (1.39 * k, 0.090 * k, 0.084 * k),
        ], seg=22, ripple_amp=0.025, ripple_freq=7)
        add_part(sc, 'body')
        add_part(make_rbox('sc_tail', sc_m, (0.058 * k, 0.024 * k, 0.24 * k),
                           loc=(0.052 * k, -0.114 * k, 1.18 * k), bevel=0.010 * k), 'body')

    if st.get('hood'):
        hood = make_loft('hood', top_m, [
            (1.30 * k, 0.118 * k, 0.082 * k, 0, 0.065 * k),
            (1.38 * k, 0.105 * k, 0.068 * k, 0, 0.072 * k),
        ], seg=18)
        add_part(hood, 'body')

    if st.get('delivery_bag'):
        bag_m = make_mat('deliv_bag', st['delivery_bag'], 0.68)
        refl_m = make_mat('deliv_refl', 0xf2ebd9, 0.38)
        add_part(make_rbox('deliv_pack', bag_m, (0.31 * k, 0.23 * k, 0.36 * k),
                           loc=(0, 0.21 * k, 1.12 * k), bevel=0.024 * k), 'body')
        add_part(make_rbox('deliv_strip', refl_m, (0.318 * k, 0.018 * k, 0.045 * k),
                           loc=(0, 0.326 * k, 1.16 * k), bevel=0.005 * k), 'body')

    if st.get('satchel'):
        sat_m = make_mat('satchel', st['satchel'], 0.48)
        add_part(make_rbox('satchel', sat_m, (0.068 * k, 0.22 * k, 0.18 * k),
                           loc=(-0.195 * k * b_mul, 0.02 * k, 0.84 * k), bevel=0.014 * k), 'body')

    # 2. REFINED ANATOMICAL ARMS (deltoid -> elbow -> slim wrist -> sculpted palm & fingers!)
    rolled = st.get('rolled_sleeves', False)
    for side, sx in (('L', 1), ('R', -1)):
        arm_tag = f'arm_{side}'
        if rolled:
            # Upper rolled sleeve + bare skin forearm!
            upper_arm = make_loft(f'uarm_{side}', top_m, [
                (z_elbow + 0.01 * k, 0.046 * k, 0.044 * k, sx * el_x, 0),
                (z_elbow + 0.12 * k, 0.052 * k, 0.050 * k, sx * ((el_x + sh_x) * 0.5), 0),
                (z_sh, 0.058 * k, 0.054 * k, sx * sh_x, 0),
                (z_sh + 0.025 * k, 0.048 * k, 0.046 * k, sx * (sh_x * 0.78), 0),
            ], seg=18)
            add_subsurf(upper_arm, 1)
            add_part(upper_arm, arm_tag)
            forearm = make_loft(f'farm_{side}', skin_m, [
                (z_hand + 0.03 * k, 0.030 * k, 0.028 * k, sx * hand_x, 0),
                (z_hand + 0.13 * k, 0.037 * k, 0.035 * k, sx * ((hand_x + el_x) * 0.5), 0),
                (z_elbow + 0.02 * k, 0.041 * k, 0.039 * k, sx * el_x, 0),
            ], seg=16)
            add_part(forearm, arm_tag)
        else:
            arm = make_loft(f'arm_{side}', top_m, [
                (z_hand + 0.035 * k, 0.037 * k, 0.035 * k, sx * hand_x, 0),
                (z_hand + 0.13 * k, 0.043 * k, 0.041 * k, sx * ((hand_x + el_x) * 0.5), 0),
                (z_elbow, 0.048 * k, 0.046 * k, sx * el_x, 0),
                (z_elbow + 0.13 * k, 0.054 * k, 0.051 * k, sx * ((el_x + sh_x) * 0.5), 0),
                (z_sh, 0.060 * k, 0.055 * k, sx * sh_x, 0),
                (z_sh + 0.025 * k, 0.048 * k, 0.046 * k, sx * (sh_x * 0.78), 0),
            ], seg=18, ripple_amp=0.015, ripple_freq=5)
            add_subsurf(arm, 1)
            add_part(arm, arm_tag)

        # Sculpted realistic tapered hand + thumb (NOT a round sphere!)
        hand = make_loft(f'hand_{side}', skin_m, [
            (z_hand - 0.068 * k, 0.018 * k, 0.026 * k, sx * hand_x, -0.008 * k),
            (z_hand - 0.025 * k, 0.025 * k, 0.038 * k, sx * hand_x, -0.006 * k),
            (z_hand + 0.018 * k, 0.026 * k, 0.034 * k, sx * hand_x, -0.002 * k),
            (z_hand + 0.042 * k, 0.026 * k, 0.025 * k, sx * hand_x, 0.0),
        ], seg=14)
        add_part(hand, arm_tag)
        thumb = make_loft(f'thumb_{side}', skin_m, [
            (z_hand - 0.022 * k, 0.011 * k, 0.012 * k, sx * (hand_x - 0.016 * k), -0.038 * k),
            (z_hand + 0.012 * k, 0.014 * k, 0.016 * k, sx * (hand_x - 0.010 * k), -0.024 * k),
        ], seg=10)
        add_part(thumb, arm_tag)

        if side == 'R' and st.get('spatula'):
            metal_m = make_mat('spat_metal', 0xd3d8dc, 0.28, 0.78)
            wood_m = make_mat('spat_wood', 0x865634, 0.64)
            add_part(make_cyl('sp_sh', metal_m, 0.008 * k, 0.28 * k,
                              loc=(-hand_x, -0.15 * k, z_hand - 0.01 * k), rot=(math.pi / 2, 0, 0), seg=10), 'hand_R')
            add_part(make_cyl('sp_gr', wood_m, 0.013 * k, 0.11 * k,
                              loc=(-hand_x, 0.02 * k, z_hand - 0.01 * k), rot=(math.pi / 2, 0, 0), seg=10), 'hand_R')
            add_part(make_rbox('sp_bl', metal_m, (0.082 * k, 0.092 * k, 0.009 * k),
                               loc=(-hand_x, -0.30 * k, z_hand - 0.01 * k), bevel=0.003 * k), 'hand_R')

    # 3. REFINED ANATOMICAL LEGS + TAILORED TROUSERS / TIGHTS + SCULPTED FOOTWEAR
    is_sneaker = st.get('sneaker', False)
    sock_m = make_mat('sock_knit', 0xede6d6 if is_sneaker else 0x353230, rough=0.90)
    foxing_m = make_mat('shoe_foxing', 0xf0ebe0 if is_sneaker else 0x261e1a, rough=0.58)
    lace_m = make_mat('shoe_lace', 0xf5f0e4, rough=0.82)
    cuff_m = make_mat('pants_cuff', st['pants'], rough=0.90)

    for side, sx in (('L', 1), ('R', -1)):
        leg_tag = f'leg_{side}'
        lx = sx * leg_x
        slim = 0.78 if st.get('skirt') else 1.0
        leg = make_loft(f'leg_{side}', pants_m, [
            (z_ankle + 0.03 * k, 0.044 * k * slim, 0.046 * k * slim, lx, 0),
            (z_ankle + 0.16 * k, 0.052 * k * slim, 0.056 * k * slim, lx, 0.006 * k),
            (z_knee, 0.056 * k * slim, 0.058 * k * slim, lx, -0.004 * k),
            (z_knee + 0.18 * k, 0.068 * k * slim, 0.072 * k * slim, lx, 0),
            (z_hip + 0.03 * k, 0.074 * k * b_mul * 0.96, 0.074 * k * b_mul * 0.96, lx * 0.90, 0),
        ], seg=20, ripple_amp=0.014 if not st.get('skirt') else 0.0, ripple_freq=5)
        add_subsurf(leg, 1)
        add_part(leg, leg_tag)

        if not st.get('skirt'):
            cuff = make_loft(f'cuff_{side}', cuff_m, [
                (z_ankle + 0.020 * k, 0.050 * k, 0.052 * k, lx, 0),
                (z_ankle + 0.058 * k, 0.048 * k, 0.050 * k, lx, 0),
            ], seg=18)
            add_part(cuff, leg_tag)

        sock = make_cyl(f'sock_{side}', sock_m, 0.036 * k, 0.068 * k,
                        loc=(lx, 0, z_ankle - 0.002 * k), seg=14, r2=0.038 * k)
        add_part(sock, leg_tag)

        shoe_upper = make_loft(f'shoe_{side}', shoe_m, [
            (0.020 * k, 0.048 * k, 0.106 * k, lx, -0.044 * k),
            (0.046 * k, 0.046 * k, 0.100 * k, lx, -0.040 * k),
            (0.068 * k, 0.041 * k, 0.074 * k, lx, -0.024 * k),
            (0.088 * k, 0.039 * k, 0.048 * k, lx, -0.004 * k),
        ], seg=20)
        add_subsurf(shoe_upper, 1)
        add_part(shoe_upper, leg_tag)

        sole_welt = make_loft(f'sole_{side}', foxing_m, [
            (0.002 * k, 0.050 * k, 0.110 * k, lx, -0.044 * k),
            (0.015 * k, 0.052 * k, 0.114 * k, lx, -0.044 * k),
            (0.024 * k, 0.050 * k, 0.110 * k, lx, -0.044 * k),
        ], seg=20)
        add_part(sole_welt, leg_tag)

        tread = make_loft(f'tread_{side}', sole_m, [
            (0.000 * k, 0.047 * k, 0.104 * k, lx, -0.044 * k),
            (0.007 * k, 0.050 * k, 0.110 * k, lx, -0.044 * k),
        ], seg=20)
        add_part(tread, leg_tag)

        if is_sneaker:
            for li, ly in enumerate((-0.050, -0.070, -0.088)):
                add_part(make_rbox(f'lace_{side}_{li}', lace_m,
                                   (0.044 * k, 0.009 * k, 0.007 * k),
                                   loc=(lx, ly * k, (0.074 - li * 0.006) * k),
                                   bevel=0.002 * k), leg_tag)
        else:
            add_part(make_rbox(f'strap_{side}', foxing_m,
                               (0.076 * k, 0.020 * k, 0.008 * k),
                               loc=(lx, -0.060 * k, 0.070 * k), bevel=0.003 * k), leg_tag)

    # 4. REFINED ANATOMICAL MINIATURE HEAD (1:5.5 proportion — sculpted jaw/chin/nose!)
    hrx = 0.096 * k * h_mul
    hry = 0.112 * k * h_mul
    hrz = 0.128 * k * h_mul

    # Graceful anatomical neck
    add_part(make_loft('neck', skin_m, [
        (z_neck - 0.03 * k, 0.054 * k, 0.052 * k),
        (z_neck + 0.04 * k, 0.046 * k, 0.046 * k),
        (z_head - 0.06 * k, 0.048 * k, 0.050 * k),
    ], seg=18), 'head')

    # Sculpted anatomical head + bridge nose + contoured ears
    skull = make_sculpted_head('skull', skin_m, z_head, hrx, hry, hrz, jaw_sharp=jaw_s)
    add_subsurf(skull, 1)
    add_part(skull, 'head')

    add_part(make_sculpted_nose('nose', nose_m, z_head, hry, hrz, k * h_mul), 'head')

    for sx in (-1, 1):
        ear = make_loft(f'ear_{sx}', skin_m, [
            (z_head - 0.030 * k * h_mul, 0.010 * k, 0.016 * k, sx * hrx * 0.96, 0.010 * k),
            (z_head - 0.004 * k * h_mul, 0.016 * k, 0.022 * k, sx * hrx * 1.00, 0.012 * k),
            (z_head + 0.026 * k * h_mul, 0.014 * k, 0.018 * k, sx * hrx * 0.96, 0.010 * k),
        ], seg=12)
        add_part(ear, 'head')

    # Conforming curved FacePatch for subtle hand-painted expressions!
    add_part(make_sculpted_face_patch('face_patch', face_m, z_head, hrx, hry, hrz, jaw_sharp=jaw_s), 'head')

    if st.get('mustache'):
        must_m = make_mat('mustache', st['mustache'], 0.72)
        for sx in (-1, 1):
            m_wing = make_loft(f'must_{sx}', must_m, [
                (z_head - 0.044 * k * h_mul, 0.014 * k, 0.012 * k, sx * 0.048 * k * h_mul, -hry * 0.96),
                (z_head - 0.036 * k * h_mul, 0.022 * k, 0.016 * k, sx * 0.024 * k * h_mul, -hry * 1.04),
                (z_head - 0.034 * k * h_mul, 0.014 * k, 0.014 * k, sx * 0.004 * k * h_mul, -hry * 1.05),
            ], seg=10)
            add_part(m_wing, 'head')

    if st.get('glasses'):
        gl_m = make_mat('glasses', 0x26201c, 0.32, 0.45)
        for sx in (-1, 1):
            bm = bmesh.new()
            segs = 18
            R = 0.026 * k * h_mul
            r = 0.0038 * k * h_mul
            rings_t = []
            for i in range(segs):
                a = 2 * math.pi * i / segs
                ca, sa = math.cos(a), math.sin(a)
                ring = []
                for j in range(8):
                    b = 2 * math.pi * j / 8
                    rad = R + r * math.cos(b)
                    vx = sx * 0.038 * k * h_mul + rad * ca
                    vy = -hry * 1.07 + r * math.sin(b)
                    vz = z_head + 0.012 * k * h_mul + rad * sa
                    ring.append(bm.verts.new((vx, vy, vz)))
                rings_t.append(ring)
            for i in range(segs):
                ni = (i + 1) % segs
                for j in range(8):
                    nj = (j + 1) % 8
                    bm.faces.new((rings_t[i][j], rings_t[ni][j], rings_t[ni][nj], rings_t[i][nj]))
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            add_part(mesh_from_bm(f'g_ring_{sx}', bm, gl_m, smooth=True), 'head')
        add_part(make_rbox('g_br', gl_m, (0.026 * k, 0.008 * k, 0.006 * k),
                           loc=(0, -hry * 1.07, z_head + 0.015 * k * h_mul), bevel=0.0015 * k), 'head')

    # 5. SCULPTED LAYERED HAIR SHELLS (lofted strand-fluted volumes, ZERO cartoon spheres!)
    hs = st.get('hairstyle', 'short_neat')
    # Base sculpted hair cap hugging upper & rear cranium
    cap_rings = [
        (z_head - 0.02 * hrz, hrx * 0.92, hry * 0.88, 0, 0.036 * hry),
        (z_head + 0.24 * hrz, hrx * 1.05, hry * 1.04, 0, 0.028 * hry),
        (z_head + 0.56 * hrz, hrx * 1.06, hry * 1.08, 0, 0.032 * hry),
        (z_head + 0.84 * hrz, hrx * 0.88, hry * 0.92, 0, 0.030 * hry),
        (z_head + 1.05 * hrz, hrx * 0.42, hry * 0.46, 0, 0.020 * hry),
    ]
    hair_cap = make_loft('hair_cap', hair_m, cap_rings, seg=26, ripple_amp=0.028, ripple_freq=14)
    add_subsurf(hair_cap, 1)
    add_part(hair_cap, 'head')

    if hs == 'long_wavy':
        # Flowing sculpted auburn curtain framing shoulders & back (Chloe!)
        curtain = make_loft('hair_curtain', hair_m, [
            (z_head - 1.55 * hrz, hrx * 1.18, hry * 0.86, 0, 0.055 * k),
            (z_head - 0.95 * hrz, hrx * 1.14, hry * 0.92, 0, 0.048 * k),
            (z_head - 0.35 * hrz, hrx * 1.12, hry * 0.96, 0, 0.042 * k),
            (z_head + 0.35 * hrz, hrx * 1.06, hry * 0.98, 0, 0.032 * k),
        ], seg=28, ripple_amp=0.055, ripple_freq=12)
        add_subsurf(curtain, 1)
        add_part(curtain, 'head')
    elif hs == 'space_buns':
        # Swept fringe + twin sculpted braided knots with crimson silk ribbons (Mei!)
        fringe = make_loft('hair_fringe', hair_m, [
            (z_head + 0.34 * hrz, hrx * 0.92, 0.036 * k, 0, -hry * 0.88),
            (z_head + 0.62 * hrz, hrx * 0.98, 0.052 * k, 0, -hry * 0.72),
            (z_head + 0.88 * hrz, hrx * 0.72, 0.042 * k, 0, -hry * 0.32),
        ], seg=18, ripple_amp=0.04, ripple_freq=8)
        add_part(fringe, 'head')
        tie_m = make_mat('bun_tie', 0xa83226, 0.62)
        for sx in (-1, 1):
            bx, by, bz = sx * 0.105 * k * h_mul, 0.025 * k, z_head + 0.115 * k * h_mul
            bun = make_loft(f'bun_{sx}', hair_m, [
                (bz - 0.038 * k, 0.032 * k, 0.032 * k, bx, by),
                (bz, 0.048 * k, 0.046 * k, bx, by),
                (bz + 0.038 * k, 0.028 * k, 0.028 * k, bx, by),
            ], seg=16, ripple_amp=0.06, ripple_freq=6)
            add_part(bun, 'head')
            add_part(make_cyl(f'buntie_{sx}', tie_m, 0.038 * k, 0.015 * k,
                              loc=(sx * 0.092 * k * h_mul, 0.025 * k, bz - 0.018 * k),
                              rot=(0, sx * math.radians(-34), 0), seg=14), 'head')
    elif hs == 'jade_bun':
        # Elegant combed-back silver chignon + emerald jade hairpin (Auntie Lin!)
        by = hry * 1.04
        bz = z_head + 0.065 * k * h_mul
        chignon = make_loft('chignon', hair_m, [
            (bz - 0.044 * k, 0.042 * k, 0.034 * k, 0, by),
            (bz, 0.058 * k, 0.046 * k, 0, by + 0.012 * k),
            (bz + 0.044 * k, 0.036 * k, 0.030 * k, 0, by),
        ], seg=18, ripple_amp=0.04, ripple_freq=8)
        add_part(chignon, 'head')
        jade_m = make_mat('jade_pin', 0x368a65, 0.22)
        add_part(make_cyl('jade_stick', jade_m, 0.0055 * k, 0.18 * k * h_mul,
                          loc=(0.01 * k, by + 0.014 * k, bz + 0.008 * k),
                          rot=(math.radians(10), math.radians(74), 0), seg=10), 'head')
        add_part(make_sphere('jade_bead', jade_m, 0.013 * k, (10, 8),
                             loc=(0.098 * k * h_mul, by + 0.016 * k, bz + 0.034 * k)), 'head')
    elif hs == 'quiff' or hs == 'parted' or hs == 'short_messy':
        # Sculpted swept front wave (Waiter Ming / David / Xiao-Bao)
        side_off = 0.018 * k if hs == 'quiff' else -0.022 * k if hs == 'parted' else 0.0
        wave = make_loft('hair_wave', hair_m, [
            (z_head + 0.56 * hrz, hrx * 0.90, hry * 0.58, side_off, -hry * 0.55),
            (z_head + 0.88 * hrz, hrx * 0.96, hry * 0.66, side_off * 1.2, -hry * 0.42),
            (z_head + 1.14 * hrz, hrx * 0.64, hry * 0.46, side_off * 1.4, -hry * 0.18),
        ], seg=20, ripple_amp=0.05, ripple_freq=9)
        add_part(wave, 'head')

    # Headgear: Chef Toque, Sous-Chef Bandana, Beret, or Backward Cap
    if st.get('chef_hat'):
        hat_m = make_mat('chef_hat', 0xf6f0e4, 0.86)
        toque = make_loft('hat_band', hat_m, [
            (z_head + 0.62 * hrz, hrx * 1.00, hry * 1.00, 0.0, 0.0),
            (z_head + 1.18 * hrz, hrx * 1.08, hry * 1.06, 0.006 * k, 0.005 * k),
            (z_head + 1.72 * hrz, hrx * 1.32, hry * 1.28, 0.014 * k, 0.010 * k),
            (z_head + 2.15 * hrz, hrx * 1.12, hry * 1.08, 0.018 * k, 0.014 * k),
            (z_head + 2.34 * hrz, hrx * 0.44, hry * 0.44, 0.020 * k, 0.016 * k),
        ], seg=24, ripple_amp=0.045, ripple_freq=10)
        add_subsurf(toque, 1)
        add_part(toque, 'head')

    if st.get('bandana'):
        bd_m = make_mat('bandana', st['bandana'], 0.84)
        band = make_loft('bandana', bd_m, [
            (z_head + 0.44 * hrz, hrx * 1.08, hry * 1.10, 0, 0.015 * hry),
            (z_head + 0.72 * hrz, hrx * 1.06, hry * 1.08, 0, 0.020 * hry),
        ], seg=22)
        add_part(band, 'head')
        for sx in (-1, 1):
            add_part(make_rbox(f'bd_tail_{sx}', bd_m, (0.024 * k, 0.014 * k, 0.085 * k),
                               loc=(sx * 0.018 * k, hry * 1.12, z_head + 0.34 * hrz),
                               bevel=0.004 * k, rot=(math.radians(24), sx * math.radians(16), 0)), 'head')

    if st.get('beret'):
        br_m = make_mat('beret', st['beret'], 0.86)
        beret = make_loft('beret', br_m, [
            (z_head + 0.68 * hrz, hrx * 1.02, hry * 1.02, 0.018 * k, 0.014 * k),
            (z_head + 0.98 * hrz, hrx * 1.24, hry * 1.20, 0.028 * k, 0.018 * k),
            (z_head + 1.22 * hrz, hrx * 0.92, hry * 0.88, 0.032 * k, 0.020 * k),
            (z_head + 1.30 * hrz, hrx * 0.25, hry * 0.25, 0.034 * k, 0.020 * k),
        ], seg=22)
        add_subsurf(beret, 1)
        add_part(beret, 'head')
        add_part(make_cyl('beret_stem', br_m, 0.008 * k, 0.025 * k,
                          loc=(0.034 * k, 0.020 * k, z_head + 1.35 * hrz), seg=8), 'head')

    if st.get('cap'):
        cap_m = make_mat('cap', st['cap'], 0.82)
        cap_dome = make_loft('cap_d', cap_m, [
            (z_head + 0.44 * hrz, hrx * 1.08, hry * 1.10, 0, 0.015 * hry),
            (z_head + 0.82 * hrz, hrx * 1.06, hry * 1.08, 0, 0.018 * hry),
            (z_head + 1.12 * hrz, hrx * 0.62, hry * 0.64, 0, 0.018 * hry),
            (z_head + 1.18 * hrz, hrx * 0.18, hry * 0.18, 0, 0.018 * hry),
        ], seg=22)
        add_part(cap_dome, 'head')
        brim_y = hry * 1.12 if st.get('cap_backwards') else -hry * 1.12
        brim_rot = math.radians(-8) if st.get('cap_backwards') else math.radians(8)
        add_part(make_rbox('cap_brim', cap_m, (0.145 * k * h_mul, 0.115 * k * h_mul, 0.014 * k),
                           loc=(0, brim_y, z_head + 0.48 * hrz),
                           bevel=0.006 * k, rot=(brim_rot, 0, 0)), 'head')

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
    add_bone('head', (0, 0, z_neck), (0, 0, z_head + hrz), b_spine)

    b_ua_L = add_bone('upper_arm_L', (sh_x, 0, z_sh), (el_x, 0, z_elbow), b_spine)
    add_bone('lower_arm_L', (el_x, 0, z_elbow), (hand_x, 0, z_hand), b_ua_L)

    b_ua_R = add_bone('upper_arm_R', (-sh_x, 0, z_sh), (-el_x, 0, z_elbow), b_spine)
    add_bone('lower_arm_R', (-el_x, 0, z_elbow), (-hand_x, 0, z_hand), b_ua_R)

    b_th_L = add_bone('thigh_L', (leg_x, 0, z_hip), (leg_x, 0, z_knee), b_hips)
    add_bone('shin_L', (leg_x, 0, z_knee), (leg_x, 0, 0.02 * k), b_th_L)

    b_th_R = add_bone('thigh_R', (-leg_x, 0, z_hip), (-leg_x, 0, z_knee), b_hips)
    add_bone('shin_R', (-leg_x, 0, z_knee), (-leg_x, 0, 0.02 * k), b_th_R)

    bpy.ops.object.mode_set(mode='OBJECT')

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
                w_sp = smoothstep(z_hip - 0.04 * k, z_waist + 0.10 * k, z)
                vgroups['spine'].add([v.index], w_sp, 'REPLACE')
                vgroups['hips'].add([v.index], 1.0 - w_sp, 'REPLACE')
            elif tag == 'skirt':
                w_leg = 1.0 - smoothstep(z_hip - 0.24 * k, z_hip + 0.02 * k, z)
                w_hips = 1.0 - w_leg
                # Smooth left/right thigh split across X=0 so walking stride flows cleanly with zero leg clipping!
                t_left = smoothstep(-0.04 * k, 0.04 * k, v.co.x)
                vgroups['hips'].add([v.index], w_hips, 'REPLACE')
                if w_leg * t_left > 0.001:
                    vgroups['thigh_L'].add([v.index], w_leg * t_left, 'REPLACE')
                if w_leg * (1.0 - t_left) > 0.001:
                    vgroups['thigh_R'].add([v.index], w_leg * (1.0 - t_left), 'REPLACE')
            elif tag == 'arm_L' or tag == 'arm_R':
                suf = 'L' if tag == 'arm_L' else 'R'
                w_low = 1.0 - smoothstep(z_elbow - 0.06 * k, z_elbow + 0.06 * k, z)
                w_up = 1.0 - w_low
                ax = abs(v.co.x)
                w_sh_spine = 1.0 - smoothstep(sh_x * 0.72, sh_x * 0.96, ax)
                vgroups['spine'].add([v.index], w_up * w_sh_spine, 'REPLACE')
                vgroups[f'upper_arm_{suf}'].add([v.index], w_up * (1.0 - w_sh_spine), 'REPLACE')
                vgroups[f'lower_arm_{suf}'].add([v.index], w_low, 'REPLACE')
            elif tag == 'leg_L' or tag == 'leg_R':
                suf = 'L' if tag == 'leg_L' else 'R'
                w_shin = 1.0 - smoothstep(z_knee - 0.06 * k, z_knee + 0.06 * k, z)
                w_hips = smoothstep(z_hip - 0.04 * k, z_hip + 0.06 * k, z)
                w_thigh = max(0.0, 1.0 - w_shin - w_hips)
                vgroups['hips'].add([v.index], w_hips, 'REPLACE')
                vgroups[f'thigh_{suf}'].add([v.index], w_thigh, 'REPLACE')
                vgroups[f'shin_{suf}'].add([v.index], w_shin, 'REPLACE')

    # Join all parts into ONE seamless multi-material SkinnedMesh
    bpy.ops.object.select_all(action='DESELECT')
    all_meshes = [o for o, _ in baked]
    for m in all_meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = all_meshes[0]
    bpy.ops.object.join()
    hero_mesh = all_meshes[0]
    hero_mesh.name = f'Char_{name}'

    # Bake per-vertex studio Ambient Occlusion & crevice shading!
    bake_figurine_vertex_ao(hero_mesh, st['height'], z_neck, z_waist, z_hip)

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
    print(f'Exported refined figurine {out_path} ({os.path.getsize(out_path) // 1024} KB)')


for char_name, spec in CHARACTERS.items():
    build_character(char_name, spec)

print('All 8 refined semi-realistic miniature figurine GLBs generated successfully!')
