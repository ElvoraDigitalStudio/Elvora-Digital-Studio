"""Build the editable ELVORA jellyfish and its animated web geometry in Blender."""
import math
import random
from pathlib import Path

import bpy
from mathutils import Vector

from math import cos, pi, sin

WORK = Path(__file__).resolve().parents[1]
TAU = 2 * pi
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)


def blender_space(point):
    x, y, z = point
    return (x, -z, y)


def mesh(name, pieces, color, roughness, transmission=0):
    vertices, uv, faces = [], [], []
    for cols, rows, sample in pieces:
        start = len(vertices)
        for row in range(rows + 1):
            for col in range(cols + 1):
                u, v = col / cols, row / rows
                vertices.append(sample(u, v))
                uv.append((u, v))
        for row in range(rows):
            for col in range(cols):
                a = start + row * (cols + 1) + col
                b = a + cols + 1
                faces.extend(((a, a + 1, b), (a + 1, b + 1, b)))
    data = bpy.data.meshes.new(name)
    data.from_pydata([blender_space(p[0]) for p in vertices], [], faces)
    data.update()
    coords = data.uv_layers.new(name="Animal UV")
    for polygon in data.polygons:
        polygon.use_smooth = True
        for loop_index in polygon.loop_indices:
            coords.data[loop_index].uv = uv[data.loops[loop_index].vertex_index]
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*color, 1)
    material.use_nodes = True
    bsdf = material.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Transmission Weight"].default_value = transmission
    bsdf.inputs["IOR"].default_value = 1.34
    data.materials.append(material)
    obj.shape_key_add(name="Riposo")
    for index, key in enumerate(("Contrazione", "Corrente"), 1):
        block = obj.shape_key_add(name=key)
        block.slider_min = -1
        for i, sample in enumerate(vertices):
            block.data[i].co = blender_space(sample[index])
    return obj


def bell(inner):
    def surface(u, v):
        a = u * TAU
        phi = .002 + 1.69 * v
        scallop = .46 * sin(21*a + .65*sin(a*7)) + .3*sin(a*10+.4) + .24*sin(a*4)
        lobe = sin(a*3 + .8)*.016 + sin(a*7)*.010
        radius = sin(phi) * (1.32 + lobe + .031*v**5*scallop - inner*.044)
        x = radius * cos(a) * 1.15 + sin(v*2.7)*.036
        z = radius * sin(a) * .96
        y = .35 + (1.01-inner*.097)*cos(phi) - inner*.019 + v**6*.055*scallop
        bend = sin(a + .8)*v**3
        return ((x,y,z),
                (x*(1-.18*v**1.25), y+.11-.21*v, z*(1-.18*v**1.25)),
                (x + .045*v*v, y+.038*bend, z-.04*v*v))
    return (144, 54, surface)


bell_object = mesh("Exumbrella", [bell(0)], (.051, .095, .49), .19, .74)
mesh("Subumbrella", [bell(1)], (.13, .065, .38), .28, .63)


def filament(angle, length, thickness, seed, inner=False):
    a0 = angle
    def surface(u, v):
        phi = u*TAU
        wind = v**1.65
        radius = (1.23 if not inner else .66)*(1-.32*v)
        angle = a0+v*.40+.23*wind*sin(seed+v*7.7)
        x = 1.10*radius*cos(angle) - (1.02+.48*sin(seed))*wind + wind*.29*sin(v*16+seed)
        z = radius*sin(angle) + wind*.30*cos(v*9+seed)
        y = .23 - v*length + v*.31*sin(v*6.8+seed)
        r = thickness*(.045 + .955*(1-v)**.69)*(1 + .14*sin(v*32+seed))
        return ((x+r*cos(phi),y,z+r*sin(phi)),
                (x+r*cos(phi)-cos(a0)*.20*(1-v)**1.85 + .26*wind,
                 y-.09*(1-v)+.20*wind,z+r*sin(phi)-sin(a0)*.20*(1-v)**1.85 + .13*wind),
                (x+r*cos(phi)-.32*wind, y+.12*wind*sin(seed+v*4), z+r*sin(phi)+.23*wind*sin(v*2+seed)))
    return (6, 74, surface)


rng = random.Random(1601)
long_strands, short_strands = [], []
for i in range(38):
    a = TAU*(i+rng.uniform(-.31,.31))/38
    long_strands.append(filament(a,rng.uniform(1.70,3.69),rng.uniform(.004,.0125),rng.uniform(0,TAU)))
for i in range(19):
    a = i*TAU/19
    short_strands.append(filament(a,rng.uniform(.72,2.1),rng.uniform(.003,.009),rng.uniform(0,TAU),True))
mesh("Tentacles", long_strands, (.53,.045,.30), .36)
mesh("InnerTentacles", short_strands, (.64,.24,.055), .33)


def oral_arm(index, side):
    angle = index*TAU/4
    length = (1.73, 2.03, 1.88, 2.20)[index]
    def surface(u,v):
        twist = angle + v*1.52 + .26*sin(v*8+index)
        center_r = (.17+.37*sin(v*1.85)+.069*v*sin(v*14+index))
        axis_x, axis_z = cos(twist), sin(twist)
        width = (.040 + .31*sin(pi*(v*.90+.06))**.81) * (1-.46*v)
        crease = sin(u*16+v*56+index*2) * sin(v*28+u*5)
        frill = .094 * u**1.7 * (sin(v*63+index)*.49 + sin(v*103+index)*.29 + sin(v*157)*.11)
        edge = side*(width*(u+.10*sin(v*38)*u**2)+frill)
        cup = .10*(u*u) + crease*.042*u + .026*sin(v*29) * (1-u)
        x = center_r*cos(angle+v*.62) - (.82+.21*sin(index))*v*v + edge*axis_x - axis_z*cup
        z = center_r*sin(angle+v*.62) + edge*axis_z + axis_x*cup
        y = .36-v*length + .114*sin(v*20+u*8)*u*u + frill
        return ((x,y,z),
                (x*(1-.12*(1-v))+.26*v*v,y+.12*v-.08*(1-v),z+.11*v*v),
                (x-.33*v*v,y+.10*v*sin(8*v+index),z+.21*v*v))
    return (20, 118, surface)


mesh("OralArms", [oral_arm(i, side) for i in range(4) for side in (-1, 1)], (.58,.28,.40), .32, .28)


def canals(u,v):
    # Four thicker lobes under the crown, visible through the translucent bell.
    theta = u*TAU
    phi = .003 + v*pi
    r = sin(phi)*(.22 + .066*cos(theta*4))
    x = r*cos(theta)
    z = r*sin(theta)
    y = .23 + .20*cos(phi)
    return ((x,y,z),(x*.80,y+.045,z*.80),(x+.018,y,z))
mesh("Gonads", [(72,35,canals)], (.61,.19,.075), .33, .24)

# A preview cycle in Blender. In the browser the same poses follow user input.
scene = bpy.context.scene
scene.frame_end = 96
for obj in scene.objects:
    keys = obj.data.shape_keys.key_blocks
    delay = 4 if obj.name.endswith("Tentacles") else 2 if obj.name == "OralArms" else 0
    for frame, value in ((1, 0), (12, .70), (25, -.26), (45, 0), (60, .70), (73, -.26), (96, 0)):
        keys["Contrazione"].value = value
        keys["Contrazione"].keyframe_insert("value", frame=min(96, frame + delay))
    for frame, value in ((1, 0), (22, .58), (53, -.49), (82, .43), (96, 0)):
        keys["Corrente"].value = value
        keys["Corrente"].keyframe_insert("value", frame=frame)
scene.frame_set(1)
scene.world.use_nodes = True
background = scene.world.node_tree.nodes.get("Background")
background.inputs["Color"].default_value = (.006, .013, .034, 1)
background.inputs["Strength"].default_value = .37

studio = bpy.data.collections.new("Studio sott’acqua")
scene.collection.children.link(studio)


def aim(obj, point):
    obj.rotation_euler = (Vector(blender_space(point)) - obj.location).to_track_quat("-Z","Y").to_euler()


def softbox(name, position, color, power, size, target):
    light = bpy.data.lights.new(name, "AREA")
    light.color, light.energy, light.shape, light.size = color, power, "DISK", size
    obj = bpy.data.objects.new(name, light)
    studio.objects.link(obj)
    obj.location = blender_space(position)
    aim(obj, target)


softbox("Luce principale", (-3,3.8,4.0), (.72,.82,1), 700, 2.8, (0,0,0))
softbox("Controluce blu", (2.1,1.9,-2.8), (.23,.43,1), 880, 2.2, (0,0,0))
softbox("Riflesso rosa", (-1.6,-1.7,-2.3), (1,.15,.41), 280, 2.6, (0,-.8,0))
camera = bpy.data.objects.new("Camera medusa", bpy.data.cameras.new("Camera medusa"))
studio.objects.link(camera)
camera.location = blender_space((.24, .33, 7.25))
aim(camera,(-.27,-.82,0))
camera.data.lens = 47
scene.camera = camera
scene.render.resolution_x = 1100
scene.render.resolution_y = 1200
scene.render.resolution_percentage = 100
scene.render.engine = "BLENDER_EEVEE"
bpy.ops.object.select_all(action="SELECT")
for obj in studio.objects:
    obj.select_set(False)
bpy.context.view_layer.objects.active = bell_object
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            view = area.spaces.active.region_3d
            view.view_rotation = Vector((.45, 5, -.8)).to_track_quat("-Z", "Y")
            view.view_distance = 6.2
            view.view_location = (-.2,0,-.7)
            area.spaces.active.shading.color_type = "MATERIAL"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(WORK / "artwork" / "ELVORA-Medusa.blend"))
bpy.ops.export_scene.gltf(
    filepath=str(WORK / "dist" / "assets" / "elvora-medusa.glb"),
    export_format="GLB", use_selection=True, export_animations=False, export_morph=True,
    export_morph_normal=False, export_attributes=False,
)
