"""Builds curved hero furniture, kitchenware, tableware & modular dish parts in Blender 4.0.2.

Outputs (GLB, Y-up, metres):
  public/assets/models/props/chair_classic.glb
  public/assets/models/props/chair_bistro.glb
  public/assets/models/props/wok_hero.glb
  public/assets/models/props/steamer_hero.glb
  public/assets/models/props/pendant_lamp.glb
  public/assets/models/props/lucky_cat.glb
  public/assets/models/props/dish_parts.glb

Run:
  blender --background --python tools/blender/build_props.py
"""
import bpy
import bmesh
import math
import os
from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT_DIR = os.path.join(ROOT, 'public', 'assets', 'models', 'props')
os.makedirs(OUT_DIR, exist_ok=True)

_mats = {}


def srgb(hex_val):
    c = [((hex_val >> s) & 255) / 255.0 for s in (16, 8, 0)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()


def make_mat(name, hex_val, rough=0.55, metal=0.0):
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


def mesh_from_bm(name, bm, material, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    me.materials.append(material)
    return link(bpy.data.objects.new(name, me))


def make_lathe(name, material, profile_rz, seg=28, smooth=True):
    """profile_rz: list of (radius, z) spun around Z axis."""
    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        if r <= 1e-5:
            v = bm.verts.new((0.0, 0.0, z))
            rings.append([v])
        else:
            ring = []
            for i in range(seg):
                a = 2.0 * math.pi * i / seg
                ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
            rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        if len(a) == 1 and len(b) > 1:
            for i in range(seg):
                j = (i + 1) % seg
                bm.faces.new((a[0], b[i], b[j]))
        elif len(b) == 1 and len(a) > 1:
            for i in range(seg):
                j = (i + 1) % seg
                bm.faces.new((a[i], b[0], a[j]))
        elif len(a) > 1 and len(b) > 1:
            for i in range(seg):
                j = (i + 1) % seg
                bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_from_bm(name, bm, material, smooth)


def make_rbox(name, material, size, loc=(0, 0, 0), bevel=0.01, rot=(0, 0, 0)):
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


def make_cyl(name, material, r1, depth, loc=(0, 0, 0), rot=(0, 0, 0), seg=16, r2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=seg,
        radius1=r1, radius2=r1 if r2 is None else r2, depth=depth
    )
    o = mesh_from_bm(name, bm, material, smooth=True)
    o.location = loc
    o.rotation_euler = rot
    return o


def make_sphere(name, material, r=1.0, seg=(18, 12), loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=r)
    o = mesh_from_bm(name, bm, material, smooth=True)
    o.location = loc
    o.scale = scale
    o.rotation_euler = rot
    return o


def make_curved_tube(name, material, points, radius=0.015, seg=12):
    """Sweeps circular cross-section along 3D polyline points."""
    bm = bmesh.new()
    rings = []
    pts = [Vector(p) for p in points]
    for idx, p in enumerate(pts):
        if idx == 0:
            t = (pts[1] - pts[0]).normalized()
        elif idx == len(pts) - 1:
            t = (pts[-1] - pts[-2]).normalized()
        else:
            t = (pts[idx + 1] - pts[idx - 1]).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        n = t.cross(up).normalized()
        b = t.cross(n).normalized()
        ring = []
        for i in range(seg):
            a = 2.0 * math.pi * i / seg
            v = p + (n * math.cos(a) + b * math.sin(a)) * radius
            ring.append(bm.verts.new(v))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_from_bm(name, bm, material, smooth=True)


def bake_all():
    dg = bpy.context.evaluated_depsgraph_get()
    for o in list(bpy.context.scene.objects):
        if o.type != 'MESH' or not o.modifiers:
            continue
        ev = o.evaluated_get(dg)
        me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
        o.modifiers.clear()
        old = o.data
        o.data = me
        bpy.data.meshes.remove(old)


def join_all(final_name):
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    if len(objs) > 1:
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
    objs[0].name = final_name


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_materials='EXPORT',
        export_normals=True,
    )
    print(f'Exported {path} ({os.path.getsize(path) // 1024} KB)')


# 1. Classic Warm Oak Bentwood / Spindle Dining Chair (faces -Y in Blender -> +Z in glTF)
def build_chair_classic():
    reset_scene()
    wood = make_mat('oak_wood', 0x9b6b43, 0.52)
    wood_dark = make_mat('oak_dark', 0x7c5332, 0.56)

    # Contoured beveled wooden seat (height = 0.45m)
    make_rbox('seat', wood, (0.44, 0.42, 0.036), loc=(0, 0.0, 0.44), bevel=0.014)
    # Under-seat apron rails
    make_rbox('apron_f', wood_dark, (0.36, 0.028, 0.045), loc=(0, -0.17, 0.405), bevel=0.004)
    make_rbox('apron_b', wood_dark, (0.36, 0.028, 0.045), loc=(0, 0.17, 0.405), bevel=0.004)
    make_rbox('apron_l', wood_dark, (0.028, 0.34, 0.045), loc=(-0.17, 0, 0.405), bevel=0.004)
    make_rbox('apron_r', wood_dark, (0.028, 0.34, 0.045), loc=(0.17, 0, 0.405), bevel=0.004)

    # 4 splayed tapered legs
    for sx in (-1, 1):
        for sy in (-1, 1):
            leg = make_cyl(
                f'leg_{sx}_{sy}', wood_dark, 0.015, 0.445,
                loc=(sx * 0.185, sy * 0.175, 0.22),
                rot=(sy * math.radians(-4.5), sx * math.radians(4.5), 0),
                seg=12, r2=0.022
            )
    # Stretcher bars between legs
    make_cyl('str_l', wood_dark, 0.010, 0.35, loc=(-0.185, 0, 0.16), rot=(math.pi / 2, 0, 0), seg=10)
    make_cyl('str_r', wood_dark, 0.010, 0.35, loc=(0.185, 0, 0.16), rot=(math.pi / 2, 0, 0), seg=10)
    make_cyl('str_m', wood_dark, 0.010, 0.36, loc=(0, 0.0, 0.16), rot=(0, math.pi / 2, 0), seg=10)

    # Curved bentwood outer hoop backrest (at +Y back of chair)
    arch_pts = []
    steps = 16
    for i in range(steps + 1):
        t = i / steps
        ang = math.pi * t
        x = -0.195 * math.cos(ang)
        z = 0.45 + 0.39 * math.sin(ang) ** 0.72
        y = 0.175 + 0.055 * math.sin(ang)
        arch_pts.append((x, y, z))
    make_curved_tube('back_hoop', wood, arch_pts, radius=0.017, seg=12)

    # 4 tapered wooden spindles supporting curved crest rail
    for sx in (-0.105, -0.036, 0.036, 0.105):
        h = 0.37 - abs(sx) * 0.32
        make_cyl('spindle', wood, 0.0085, h, loc=(sx, 0.195, 0.45 + h * 0.5), rot=(math.radians(-6), 0, 0), seg=10, r2=0.007)

    # Slight horizontal curved mid-back slat
    slat_pts = [(-0.18 + 0.36 * i / 10, 0.205 + 0.028 * math.sin(math.pi * i / 10), 0.70) for i in range(11)]
    make_curved_tube('mid_rail', wood, slat_pts, radius=0.013, seg=10)

    bake_all()
    join_all('chair_classic')
    export_glb('chair_classic.glb')


# 2. Modern Mid-Century Walnut & Linen Bistro Chair (for P0 furniture-swap test!)
def build_chair_bistro():
    reset_scene()
    walnut = make_mat('walnut', 0x523624, 0.44)
    linen = make_mat('linen_cushion', 0xdcd2be, 0.88)

    # Upholstered linen seat cushion + walnut frame
    make_rbox('seat_frame', walnut, (0.45, 0.43, 0.032), loc=(0, 0, 0.425), bevel=0.010)
    make_rbox('cushion', linen, (0.42, 0.40, 0.048), loc=(0, -0.005, 0.460), bevel=0.020)

    for sx in (-1, 1):
        for sy in (-1, 1):
            make_cyl(
                f'leg_{sx}_{sy}', walnut, 0.014, 0.435,
                loc=(sx * 0.185, sy * 0.175, 0.215),
                rot=(sy * math.radians(-5.5), sx * math.radians(5.5), 0),
                seg=12, r2=0.021
            )

    # Rear uprights rising to wrap-around curved walnut backrest
    for sx in (-0.175, 0.175):
        make_cyl('post', walnut, 0.015, 0.36, loc=(sx, 0.195, 0.59), rot=(math.radians(-7), 0, 0), seg=12, r2=0.014)

    # Wrap-around curved backrest band
    bm = bmesh.new()
    segs = 18
    loops = []
    for i in range(segs + 1):
        t = i / segs
        a = -math.pi * 0.55 + math.pi * 1.1 * t  # wraps smoothly around back
        cx = 0.215 * math.sin(a)
        cy = 0.02 + 0.205 * math.cos(a)
        # band cross-section (thick curved shell)
        n = Vector((math.sin(a), math.cos(a), 0)).normalized()
        pts = [
            Vector((cx, cy, 0.67)) - n * 0.014,
            Vector((cx, cy, 0.67)) + n * 0.014,
            Vector((cx, cy, 0.80)) + n * 0.012,
            Vector((cx, cy, 0.80)) - n * 0.012,
        ]
        loops.append([bm.verts.new(p) for p in pts])
    for l0, l1 in zip(loops, loops[1:]):
        for k in range(4):
            kn = (k + 1) % 4
            bm.faces.new((l0[k], l0[kn], l1[kn], l1[k]))
    bm.faces.new(list(reversed(loops[0])))
    bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = mesh_from_bm('back_band', bm, walnut, smooth=True)
    m = o.modifiers.new('bevel', 'BEVEL')
    m.width = 0.005
    m.segments = 2

    bake_all()
    join_all('chair_bistro')
    export_glb('chair_bistro.glb')


# 3. Hero Cast-Iron Chinese Wok with Wooden Handle
def build_wok():
    reset_scene()
    iron = make_mat('seasoned_iron', 0x26282c, 0.38, 0.72)
    wood = make_mat('wok_handle_wood', 0x865634, 0.62)
    steel = make_mat('rivet_steel', 0xb8bec4, 0.30, 0.85)

    # Outer + inner curved wok bowl profile (radius 0.22m)
    profile = [
        (0.0, 0.0),
        (0.06, 0.008),
        (0.12, 0.032),
        (0.175, 0.072),
        (0.215, 0.120),
        (0.225, 0.132),
        (0.218, 0.134),
        (0.208, 0.120),
        (0.168, 0.074),
        (0.115, 0.036),
        (0.056, 0.014),
        (0.0, 0.007),
    ]
    make_lathe('wok_body', iron, profile, seg=28, smooth=True)

    # Riveted bracket + long wooden handle (along +Y toward chef)
    make_rbox('bracket', steel, (0.044, 0.06, 0.016), loc=(0, 0.23, 0.135), bevel=0.003, rot=(math.radians(24), 0, 0))
    make_cyl('wood_handle', wood, 0.016, 0.22, loc=(0, 0.33, 0.185), rot=(math.radians(66), 0, 0), seg=14, r2=0.021)

    # Opposite helper ear loop
    ear_pts = [(-0.045, -0.218, 0.125), (-0.045, -0.260, 0.145), (0.0, -0.268, 0.150), (0.045, -0.260, 0.145), (0.045, -0.218, 0.125)]
    make_curved_tube('helper_ear', steel, ear_pts, radius=0.007, seg=8)

    bake_all()
    join_all('wok_hero')
    export_glb('wok_hero.glb')


# 4. 3-Tier Bamboo Dim Sum Steamer Stack
def build_steamer():
    reset_scene()
    bamboo = make_mat('bamboo_body', 0xc9a36a, 0.72)
    bamboo_band = make_mat('bamboo_band', 0xa67c46, 0.68)
    lid_weave = make_mat('bamboo_lid', 0xd3b17a, 0.76)

    for tier in range(3):
        z0 = tier * 0.085
        make_cyl(f'tier_{tier}', bamboo, 0.145, 0.082, loc=(0, 0, z0 + 0.041), seg=24)
        make_cyl(f'band_b_{tier}', bamboo_band, 0.150, 0.014, loc=(0, 0, z0 + 0.012), seg=24)
        make_cyl(f'band_t_{tier}', bamboo_band, 0.150, 0.014, loc=(0, 0, z0 + 0.072), seg=24)

    # Domed lid + arched bamboo handle
    lid_z = 3 * 0.085
    lid_prof = [
        (0.152, lid_z),
        (0.152, lid_z + 0.022),
        (0.138, lid_z + 0.040),
        (0.085, lid_z + 0.056),
        (0.0, lid_z + 0.060),
    ]
    make_lathe('lid', lid_weave, lid_prof, seg=24)
    handle_pts = [(-0.045, 0, lid_z + 0.055), (-0.032, 0, lid_z + 0.088), (0.0, 0, lid_z + 0.095), (0.032, 0, lid_z + 0.088), (0.045, 0, lid_z + 0.055)]
    make_curved_tube('lid_handle', bamboo_band, handle_pts, radius=0.009, seg=8)

    bake_all()
    join_all('steamer_hero')
    export_glb('steamer_hero.glb')


# 5. Sculpted Warm Ceramic/Brass Pendant Shade
def build_pendant():
    reset_scene()
    shade_out = make_mat('shade_outer', 0xd8cdb9, 0.45)
    brass = make_mat('brass', 0xc29c59, 0.30, 0.85)
    cord = make_mat('cord', 0x262422, 0.80)
    bulb = make_mat('bulb', 0xfff0cc, 0.15)
    bulb.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1.0, 0.86, 0.56, 1.0)
    bulb.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 3.5

    make_cyl('cord', cord, 0.006, 0.70, loc=(0, 0, 0.35), seg=8)
    make_cyl('cap', brass, 0.032, 0.055, loc=(0, 0, 0.01), seg=16, r2=0.022)
    prof = [
        (0.025, 0.0),
        (0.065, -0.025),
        (0.135, -0.075),
        (0.185, -0.135),
        (0.195, -0.155),
        (0.188, -0.158),
        (0.130, -0.082),
        (0.022, -0.010),
    ]
    make_lathe('shade', shade_out, prof, seg=24)
    make_sphere('bulb', bulb, 0.042, (14, 10), loc=(0, 0, -0.095))

    bake_all()
    join_all('pendant_lamp')
    export_glb('pendant_lamp.glb')


# 6. Cashier Lucky Cat (Maneki-neko)
def build_lucky_cat():
    reset_scene()
    porcelain = make_mat('cat_white', 0xf3eee4, 0.24)
    red_collar = make_mat('cat_red', 0xb3382c, 0.45)
    gold = make_mat('cat_gold', 0xd6a646, 0.25, 0.82)
    dark = make_mat('cat_ink', 0x231e1b, 0.35)

    make_sphere('body', porcelain, 1.0, (16, 12), loc=(0, 0, 0.075), scale=(0.062, 0.058, 0.078))
    make_sphere('head', porcelain, 1.0, (16, 12), loc=(0, 0, 0.165), scale=(0.058, 0.054, 0.052))
    for sx in (-1, 1):
        make_cyl(f'ear_{sx}', porcelain, 0.018, 0.036, loc=(0.036 * sx, 0, 0.212), rot=(0, math.radians(-18 * sx), 0), seg=10, r2=0.002)
        make_sphere(f'eye_{sx}', dark, 0.006, (8, 6), loc=(0.022 * sx, -0.049, 0.172))
    # Raised beckoning paw
    make_cyl('paw_l', porcelain, 0.016, 0.068, loc=(0.054, -0.022, 0.155), rot=(math.radians(15), math.radians(-12), 0), seg=10)
    make_cyl('collar', red_collar, 0.052, 0.016, loc=(0, 0, 0.122), seg=18)
    make_sphere('bell', gold, 0.014, (10, 8), loc=(0, -0.055, 0.118))
    make_rbox('koban', gold, (0.042, 0.012, 0.055), loc=(-0.012, -0.056, 0.072), bevel=0.005)

    bake_all()
    join_all('lucky_cat')
    export_glb('lucky_cat.glb')


# 7. Modular 3D Dish & Tableware Parts Pack (kept as separate named objects!)
def build_dish_parts():
    reset_scene()
    ceramic_w = make_mat('ceramic_white', 0xf0ebe1, 0.22)
    ceramic_rim = make_mat('ceramic_celadon', 0x678578, 0.26)
    slate = make_mat('slate_dark', 0x2c2f34, 0.62)
    dough_boil = make_mat('dough_boiled', 0xeee5cf, 0.42)
    dough_fry = make_mat('dough_fried', 0xd59642, 0.46)
    cheese_m = make_mat('cheese_melt', 0xefb738, 0.24)
    tofu_m = make_mat('tofu', 0xf4ecda, 0.34)
    chicken_m = make_mat('chicken', 0xa8552b, 0.38)
    peanut_m = make_mat('peanut', 0xc9965c, 0.56)
    pine_m = make_mat('pineapple', 0xf0be32, 0.32)
    rice_m = make_mat('rice', 0xf6f2e8, 0.62)
    chili_m = make_mat('chili', 0xb6271d, 0.30)
    scallion_m = make_mat('scallion', 0x4b873e, 0.42)
    egg_m = make_mat('egg', 0xf0c94f, 0.50)
    paper_m = make_mat('takeout_paper', 0xf2ede4, 0.82)
    wire_m = make_mat('wire', 0xb8bec2, 0.30, 0.85)
    soy_glass = make_mat('soy_dark', 0x2a1812, 0.14)
    soy_cap = make_mat('soy_red', 0xa83226, 0.35)

    # All parts placed at origin (0,0,0) as independent named objects so DishComposer can clone them cleanly!
    # 1. Ceramic round dinner plate (diameter ~0.24m)
    make_lathe('plate_ceramic', ceramic_w, [
        (0.0, 0.0), (0.068, 0.0), (0.075, 0.008), (0.118, 0.022), (0.122, 0.025),
        (0.116, 0.027), (0.072, 0.013), (0.0, 0.010)
    ], seg=28)

    # 2. Ceramic deep Chinese bowl (diameter ~0.18m)
    make_lathe('bowl_ceramic', ceramic_w, [
        (0.0, 0.0), (0.044, 0.0), (0.046, 0.012), (0.078, 0.045), (0.092, 0.078),
        (0.086, 0.080), (0.071, 0.048), (0.040, 0.016), (0.0, 0.014)
    ], seg=26)

    # 3. Fine-dining matte slate platter
    make_rbox('plate_slate', slate, (0.25, 0.18, 0.014), loc=(0, 0, 0.007), bevel=0.004)

    # 4. Sculpted pleated crescent boiled dumpling (jiaozi!)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co
        # flatten bottom, pinch curved crescent top ridge with pleats!
        z_new = max(-0.25, z)
        ridge = max(0.0, z_new)
        pleat = 0.003 * math.sin(x * 18.0) * ridge
        curve_y = 0.011 * (1.0 - x * x)
        v.co = Vector((x * 0.032, (y * (0.015 * (1.0 - 0.65 * ridge))) + curve_y + pleat, (z_new + 0.25) * 0.019))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh_from_bm('dumpling_boiled', bm, dough_boil, smooth=True)

    # 5. Crispy golden fried dumpling (slightly plumper golden crust)
    bm2 = bmesh.new()
    bmesh.ops.create_uvsphere(bm2, u_segments=14, v_segments=10, radius=1.0)
    for v in bm2.verts:
        x, y, z = v.co
        z_new = max(-0.25, z)
        ridge = max(0.0, z_new)
        pleat = 0.0035 * math.sin(x * 16.0) * ridge
        curve_y = 0.010 * (1.0 - x * x)
        v.co = Vector((x * 0.034, (y * (0.016 * (1.0 - 0.58 * ridge))) + curve_y + pleat, (z_new + 0.25) * 0.020))
    bmesh.ops.recalc_face_normals(bm2, faces=bm2.faces)
    mesh_from_bm('dumpling_fried', bm2, dough_fry, smooth=True)

    # 6. Melted gooey cheese blanket / drizzle ribbon (for Cheese Fried Dumplings!)
    bm3 = bmesh.new()
    bmesh.ops.create_uvsphere(bm3, u_segments=18, v_segments=12, radius=1.0)
    for v in bm3.verts:
        x, y, z = v.co
        ang = math.atan2(y, x)
        drip = 1.0 + 0.26 * math.sin(ang * 5.0) + 0.14 * math.cos(ang * 3.0)
        z_wavy = z * 0.009 - 0.005 * max(0.0, (x * x + y * y) - 0.3) * drip
        v.co = Vector((x * 0.068 * drip, y * 0.056 * drip, z_wavy + 0.008))
    bmesh.ops.recalc_face_normals(bm3, faces=bm3.faces)
    mesh_from_bm('cheese_melt', bm3, cheese_m, smooth=True)

    # 7. Silky beveled tofu cube
    make_rbox('tofu_cube', tofu_m, (0.021, 0.021, 0.018), loc=(0, 0, 0.009), bevel=0.0035)

    # 8. Glazed diced chicken chunk
    make_rbox('chicken_chunk', chicken_m, (0.020, 0.016, 0.014), loc=(0, 0, 0.007), bevel=0.0045)

    # 9. Roasted peanut
    make_sphere('peanut_piece', peanut_m, 1.0, (10, 8), loc=(0, 0, 0.005), scale=(0.009, 0.0055, 0.005))

    # 10. Golden curved pineapple wedge!
    bm4 = bmesh.new()
    bmesh.ops.create_cube(bm4, size=1.0)
    for v in bm4.verts:
        x, y, z = v.co
        # wedge taper along y
        taper = 0.55 if y < 0 else 1.15
        v.co = Vector((x * 0.024 * taper, y * 0.022, z * 0.012 + 0.006))
    o_pine = mesh_from_bm('pineapple_chunk', bm4, pine_m, smooth=True)
    m_b = o_pine.modifiers.new('bevel', 'BEVEL')
    m_b.width = 0.0025
    m_b.segments = 2

    # 11. Fluffy mound of rice
    bm5 = bmesh.new()
    bmesh.ops.create_uvsphere(bm5, u_segments=18, v_segments=12, radius=1.0)
    for v in bm5.verts:
        x, y, z = v.co
        z_clip = max(0.0, z)
        bump = 1.0 + 0.045 * math.sin(x * 22.0) * math.cos(y * 22.0)
        v.co = Vector((x * 0.072 * bump, y * 0.072 * bump, z_clip * 0.052 * bump))
    bmesh.ops.recalc_face_normals(bm5, faces=bm5.faces)
    mesh_from_bm('rice_mound', bm5, rice_m, smooth=True)

    # 12. Dried chili segment
    make_cyl('chili_piece', chili_m, 0.005, 0.022, loc=(0, 0, 0.005), rot=(math.pi / 2, 0, 0.4), seg=8, r2=0.003)

    # 13. Scallion ring & egg flake
    make_cyl('scallion_ring', scallion_m, 0.0055, 0.003, loc=(0, 0, 0.002), seg=10)
    make_sphere('egg_bit', egg_m, 1.0, (8, 6), loc=(0, 0, 0.004), scale=(0.009, 0.007, 0.004))

    # 14. Ceramic teacup
    make_lathe('tea_cup', ceramic_rim, [
        (0.0, 0.0), (0.022, 0.0), (0.029, 0.052), (0.031, 0.062),
        (0.027, 0.062), (0.024, 0.050), (0.018, 0.008), (0.0, 0.007)
    ], seg=18)

    # 15. Classic folded NY Chinese takeout oyster pail
    bm6 = bmesh.new()
    bmesh.ops.create_cube(bm6, size=1.0)
    for v in bm6.verts:
        x, y, z = v.co
        top_w = 1.28 if z > 0 else 0.88
        v.co = Vector((x * 0.088 * top_w, y * 0.074 * top_w, (z + 0.5) * 0.098))
    o_pail = mesh_from_bm('takeout_pail', bm6, paper_m, smooth=False)
    mb6 = o_pail.modifiers.new('bevel', 'BEVEL')
    mb6.width = 0.003
    mb6.segments = 1

    # 16. Soy sauce glass bottle
    make_lathe('soy_bottle', soy_glass, [
        (0.0, 0.0), (0.026, 0.0), (0.028, 0.045), (0.015, 0.092), (0.014, 0.105), (0.0, 0.105)
    ], seg=16)

    # 17. Pleated Xiaolongbao bun + molten dark chocolate lava crown (for Mischievous Fusion!)
    choco_m = make_mat('choco_lava', 0x3b1e14, 0.16)
    make_lathe('bao_bun', dough_boil, [
        (0.0, 0.0), (0.020, 0.0), (0.026, 0.012), (0.023, 0.026), (0.010, 0.035), (0.006, 0.040), (0.0, 0.039)
    ], seg=18)
    make_sphere('choco_drop', choco_m, 1.0, (12, 8), loc=(0, 0, 0.006), scale=(0.015, 0.014, 0.007))

    # 18. Golden Crispy Fried Mantou Bun + Creamy Vanilla Ice Cream Scoop (for Ice-Cream Fried Mantou!)
    vanilla_m = make_mat('vanilla_cream', 0xf9f1dc, 0.52)
    make_rbox('mantou_bun', dough_fry, (0.068, 0.048, 0.042), loc=(0, 0, 0.021), bevel=0.016)
    make_sphere('icecream_scoop', vanilla_m, 0.028, (16, 12), loc=(0, 0, 0.026))

    bake_all()
    bpy.context.view_layer.update()
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH':
            mw = o.matrix_world.copy()
            o.data.transform(mw)
            o.location = (0.0, 0.0, 0.0)
            o.rotation_euler = (0.0, 0.0, 0.0)
            o.scale = (1.0, 1.0, 1.0)
    export_glb('dish_parts.glb')


build_chair_classic()
build_chair_bistro()
build_wok()
build_steamer()
build_pendant()
build_lucky_cat()
build_dish_parts()
print('All Blender props & modular dish parts generated successfully.')
