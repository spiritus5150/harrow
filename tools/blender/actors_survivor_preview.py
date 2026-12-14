"""Preview renders of survivor.glb: rest pose and animation frames with weapons attached.
python3 actors_survivor_preview.py [quick]"""
import sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Matrix, Vector
import actors_common as C
import actors_survivor as SV


def load(weapon=None):
    C.reset_scene()
    bpy.context.scene.render.fps = 30
    objs = C.import_glb(os.path.join(C.OUT, 'survivor.glb'))
    arm = next(o for o in objs if o.type == 'ARMATURE')
    for o in objs:
        if o.type == 'MESH' and o.parent is None and o.name.startswith('Ico'):
            bpy.data.objects.remove(o)
    ad = arm.animation_data
    if ad:
        for t in ad.nla_tracks: t.mute = True
    w = None
    if weapon:
        w = [o for o in C.import_glb(os.path.join(C.OUT, weapon + '.glb')) if o.type == 'MESH'][0]
    return arm, w


def pose(arm, w, clip, frame):
    if clip:
        SV.set_action(arm, bpy.data.actions[clip]); bpy.context.scene.frame_set(frame)
    else:
        arm.animation_data.action = None
        for b in arm.pose.bones:
            b.rotation_quaternion = (1, 0, 0, 0); b.location = (0, 0, 0)
    bpy.context.view_layer.update()
    if w:
        Hrest = arm.data.bones['DEF-hand.R'].matrix_local
        w.matrix_world = arm.matrix_world @ arm.pose.bones['DEF-hand.R'].matrix @ (Hrest.inverted() @ SV.attach_rest_b())


def shot(name, clip, frame, weapon, views, focus=(0, 0.92, 0), radius=1.12, res=(520, 640), samples=20):
    arm, w = load(weapon)
    pose(arm, w, clip, frame)
    return C.render_views(os.path.join(C.SCRATCH, name), views=views, focus=focus, radius=radius, res=res, samples=samples,
                          cols=len(views), floor_y=0.0, fov=30, bright=0.38)


def run(which=None):
    S = [
        ('prev_surv_rest.png', None, 0, None, ((0, 5), (90, 5), (180, 8), (35, 12))),
        ('prev_surv_rifle.png', 'rifle_idle', 0, 'carbine', ((20, 8), (-70, 8), (150, 12), (-25, 30))),
        ('prev_surv_run.png', 'run', 8, None, ((30, 8), (-90, 5), (160, 10))),
        ('prev_surv_crouch.png', 'crouch_idle', 0, None, ((30, 10), (-90, 5), (150, 12))),
        ('prev_surv_riflewalk.png', 'rifle_walk', 10, 'carbine', ((25, 8), (-80, 6), (160, 12))),
        ('prev_surv_pistol.png', 'pistol_idle', 0, 'pistol', ((25, 8), (-80, 6), (150, 12))),
        ('prev_surv_sprint.png', 'sprint', 5, None, ((30, 8), (-90, 5), (160, 10))),
        ('prev_surv_riflecrouch.png', 'rifle_crouch_idle', 0, 'hunting_rifle', ((25, 8), (-80, 6), (160, 12))),
        ('prev_surv_roll.png', 'roll', 18, None, ((30, 8), (-90, 5))),
        ('prev_surv_death.png', 'death', 70, None, ((30, 25), (-90, 15))),
        ('prev_surv_closeup.png', 'rifle_idle', 0, 'carbine', ((15, 5), (-60, 10), (160, 15)), (0, 1.45, 0.05), 0.5),
        ('prev_surv_legs.png', 'crouch_walk', 12, None, ((20, -5), (-110, 0), (180, 5)), (0, 0.5, 0.0), 0.75),
        ('prev_surv_sit.png', 'sit', 0, None, ((30, 8), (-90, 5))),
    ]
    for s in S:
        if which and not any(k in s[0] for k in which): continue
        shot(*s)


if __name__ == '__main__':
    run([a for a in sys.argv[1:]] or None)
