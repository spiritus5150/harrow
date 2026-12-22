"""Contact-sheet renderer for the prop kit: imports exported GLBs, applies preview PBR colours by
material name with vertex AO multiplied in, renders with Cycles.

usage: python3 prop_preview.py <sheet_name> <prop> [<prop> ...] [--yaw=35] [--samples=24] [--elev=22]
"""
import bpy, math, os, sys
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__))
from prop_lib import MATS, OUT

DST = '/tmp/claude-0/s/376282304167/scratchpad/props'
CULL = any(a == '--cull=1' for a in sys.argv)


def setup_mat(mat):
    name = mat.name.split('.')[0]
    col, metal, rough, emit = MATS.get(name, ((1, 0, 1), 0, .5, 0))
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    vc = nt.nodes.new('ShaderNodeVertexColor')
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = 1
    mix.inputs[6].default_value = (*col, 1)
    nt.links.new(vc.outputs['Color'], mix.inputs[7])
    nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*col, 1)
        b.inputs['Emission Strength'].default_value = emit
    if name == 'glass':
        b.inputs['Alpha'].default_value = 0.55
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    if CULL:        # --cull=1: back faces invisible to the camera, as with single-sided glTF materials in engine
        em = nt.nodes.new('ShaderNodeBsdfTransparent')
    else:           # debug: back faces glow magenta
        em = nt.nodes.new('ShaderNodeEmission')
        em.inputs[0].default_value = (1, 0, 1, 1)
        em.inputs[1].default_value = 2.0
    ms = nt.nodes.new('ShaderNodeMixShader')
    lp = nt.nodes.new('ShaderNodeLightPath')
    mm = nt.nodes.new('ShaderNodeMath')
    mm.operation = 'MULTIPLY'
    nt.links.new(geo.outputs['Backfacing'], mm.inputs[0])
    nt.links.new(lp.outputs['Is Camera Ray'], mm.inputs[1])
    nt.links.new(mm.outputs[0], ms.inputs[0])
    nt.links.new(b.outputs[0], ms.inputs[1])
    nt.links.new(em.outputs[0], ms.inputs[2])
    nt.links.new((b if name == 'glass' else ms).outputs[0], out.inputs[0])


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    opt = dict(a[2:].split('=') for a in sys.argv[1:] if a.startswith('--'))
    yaw = math.radians(float(opt.get('yaw', 35)))
    sheet, names = args[0], args[1:]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    x = 0.0
    row_z = 0.0
    row_depth = 0.0
    maxw = float(opt.get('roww', 1e9))
    lo, hi = Vector((1e9, 1e9, 1e9)), Vector((-1e9, -1e9, -1e9))
    # human reference 0.5 x 1.8 x 0.3
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-0.6, 0, 0.9), scale=(0.5, 0.3, 1.8))
    ref = bpy.context.object
    m = bpy.data.materials.new('ref')
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, .35, 0, 1)
    ref.data.materials.append(m)
    lo.x, hi.x = -0.9, -0.3
    for nm in names:
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, nm + '.glb'))
        obs = [o for o in bpy.data.objects if o not in before]
        root = [o for o in obs if o.parent is None][0]
        root.rotation_mode = 'XYZ'
        root.rotation_euler.z += yaw
        bpy.context.view_layer.update()
        mn, mx = Vector((1e9, 1e9, 1e9)), Vector((-1e9, -1e9, -1e9))
        for o in obs:
            if o.type == 'MESH':
                for c in o.bound_box:
                    w = o.matrix_world @ Vector(c)
                    mn = Vector(map(min, mn, w))
                    mx = Vector(map(max, mx, w))
        w = mx.x - mn.x
        if x + w > maxw and x > 0:
            x = 0.0
            row_z -= row_depth + 0.6 + 0.9 * (mx.z - mn.z)
            row_depth = 0
        dx = x - mn.x + 0.4
        dy = row_z - mx.y
        root.location.x += dx
        root.location.y += dy
        x += w + 0.4 + 0.15 * w
        row_depth = max(row_depth, mx.y - mn.y)
        lo = Vector(map(min, lo, mn + Vector((dx, dy, 0))))
        hi = Vector(map(max, hi, mx + Vector((dx, dy, 0))))
    for mat in bpy.data.materials:
        if mat.name != 'ref':
            setup_mat(mat)
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, -0.002))
    g = bpy.context.object
    gm = bpy.data.materials.new('ground')
    gm.use_nodes = True
    gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.33, .33, .32, 1)
    gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .9
    g.data.materials.append(gm)
    # light
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy = 3.0
    sun.angle = math.radians(3)
    so = bpy.data.objects.new('sun', sun)
    so.rotation_euler = (math.radians(50), 0, math.radians(float(opt.get('sun', -40))))
    sc.collection.objects.link(so)
    world = bpy.data.worlds.new('w')
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes['Background']
    bg.inputs[0].default_value = (.62, .70, .82, 1)
    bg.inputs[1].default_value = 0.9
    # camera
    cam = bpy.data.cameras.new('cam')
    cam.lens = 50
    co = bpy.data.objects.new('cam', cam)
    sc.collection.objects.link(co)
    sc.camera = co
    elev = math.radians(float(opt.get('elev', 20)))
    W, H = int(opt.get('w', 960)), int(opt.get('h', 720))
    hfov = 2 * math.atan(18 / 50)
    vfov = 2 * math.atan(18 * H / W / 50)
    ctr = (lo + hi) / 2
    fwd = Vector((0, math.cos(elev), -math.sin(elev)))
    right = Vector((1, 0, 0))
    up = right.cross(fwd)
    cs = [Vector((x, y, z)) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (0, hi.z)]
    print('bounds', lo, hi)
    dist = 1.0
    for _ in range(60):
        cp = ctr - fwd * dist
        ok = all(abs((c - cp).dot(right)) <= (c - cp).dot(fwd) * math.tan(hfov / 2) * 0.94 and
                 abs((c - cp).dot(up)) <= (c - cp).dot(fwd) * math.tan(vfov / 2) * 0.94 and (c - cp).dot(fwd) > 0.1
                 for c in cs)
        if ok:
            break
        dist *= 1.08
    dist *= float(opt.get('zoom', 0.85))
    co.location = ctr - fwd * dist
    d = ctr - co.location
    co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = int(opt.get('samples', 24))
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 3
    sc.render.threads_mode = 'FIXED'
    sc.render.threads = 3
    sc.render.resolution_x, sc.render.resolution_y = W, H
    sc.view_settings.view_transform = 'Standard'
    os.makedirs(DST, exist_ok=True)
    sc.render.filepath = os.path.join(DST, sheet + '.png')
    try:
        bpy.ops.render.render(write_still=True)
    except Exception as e:
        sc.cycles.use_denoising = False
        bpy.ops.render.render(write_still=True)
    print('wrote', sc.render.filepath)


main()
