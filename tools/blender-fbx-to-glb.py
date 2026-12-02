"""
Blender 无头转换工作脚本：将单个 Synty FBX 与主图集贴图绑定后导出为 Three.js 友好的 GLB。
原因：Unity 导出的 FBX 材质常丢失贴图路径，且朝向与 Three.js (-Z 为车头) 相反；
      在导出阶段统一绑定贴图、居中贴地并翻转 180 度，运行期加载即可直接对齐碰撞体。
用法：blender --background --python tools/blender-fbx-to-glb.py -- <manifest_json_path>
"""
import json
import math
import sys
from pathlib import Path
import bpy
from mathutils import Vector


def clear_scene() -> None:
    """清空 Blender 默认场景中的灯光、相机与立方体，确保导出文件纯净。"""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def bind_atlas_texture_to_all_meshes(texture_path: Path) -> None:
    """为导入的所有网格材质绑定 Synty 主图集贴图，并将 2K 贴图缩放至 1K 控制 GLB 体积。"""
    image = bpy.data.images.load(str(texture_path), check_existing=True)
    if image.size[0] > 1024 or image.size[1] > 1024:
        image.scale(1024, 1024)
    material = bpy.data.materials.new(name="SyntyAtlasMaterial")
    material.use_nodes = True
    node_tree = material.node_tree
    principled = node_tree.nodes.get("Principled BSDF")
    if principled is None:
        return

    texture_node = node_tree.nodes.new(type="ShaderNodeTexImage")
    texture_node.image = image
    node_tree.links.new(texture_node.outputs["Color"], principled.inputs["Base Color"])
    if "Roughness" in principled.inputs:
        principled.inputs["Roughness"].default_value = 0.82
    if "Metallic" in principled.inputs:
        principled.inputs["Metallic"].default_value = 0.08

    for scene_object in bpy.data.objects:
        if scene_object.type != "MESH":
            continue
        scene_object.data.materials.clear()
        scene_object.data.materials.append(material)


def normalize_transform_for_threejs(rotate_y_degrees: float) -> None:
    """将模型水平居中、底部贴齐 Y=0 地面，并按指定角度对齐 Three.js 前向轴。"""
    mesh_objects = [obj for obj in bpy.data.objects if obj.type == "MESH"]
    if not mesh_objects:
        return

    bpy.context.view_layer.update()

    # 旋转根节点（将 Unity +Z 前向对齐至 Three.js -Z 前向）
    if abs(rotate_y_degrees) > 0.01:
        root_objects = [obj for obj in bpy.data.objects if obj.parent is None]
        for root_object in root_objects:
            root_object.rotation_euler[2] += math.radians(rotate_y_degrees)
        bpy.context.view_layer.update()

    min_x = min_y = min_z = float("inf")
    max_x = max_y = max_z = float("-inf")
    for mesh_object in mesh_objects:
        for corner in mesh_object.bound_box:
            world_corner = mesh_object.matrix_world @ Vector(corner)
            min_x = min(min_x, world_corner.x)
            min_y = min(min_y, world_corner.y)
            min_z = min(min_z, world_corner.z)
            max_x = max(max_x, world_corner.x)
            max_y = max(max_y, world_corner.y)
            max_z = max(max_z, world_corner.z)

    center_x = (min_x + max_x) * 0.5
    center_y = (min_y + max_y) * 0.5
    # Blender Z 轴对应导出 glTF 后的 Y 轴（高度轴）。
    root_objects = [obj for obj in bpy.data.objects if obj.parent is None]
    for root_object in root_objects:
        root_object.location.x -= center_x
        root_object.location.y -= center_y
        root_object.location.z -= min_z


def convert_single_asset(entry: dict) -> None:
    """执行单个 FBX 到 GLB 的导入、贴图绑定、对齐与导出。"""
    clear_scene()
    fbx_path = Path(entry["fbxPath"])
    texture_path = Path(entry["texturePath"])
    output_path = Path(entry["outputGlbPath"])
    rotate_degrees = float(entry.get("rotateDegrees", 180.0))

    output_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.import_scene.fbx(filepath=str(fbx_path))
    bind_atlas_texture_to_all_meshes(texture_path)
    normalize_transform_for_threejs(rotate_degrees)

    bpy.ops.export_scene.gltf(
        filepath=str(output_path),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_image_format="JPEG",
        export_image_quality=82,
    )


def main() -> None:
    """读取命令行传入的转换清单并批量导出 GLB。"""
    if "--" not in sys.argv:
        raise ValueError("缺少 -- <manifest_json_path> 参数")
    separator_index = sys.argv.index("--")
    manifest_path = Path(sys.argv[separator_index + 1])
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    for entry in manifest:
        convert_single_asset(entry)
        print(f"[GLB OK] {entry['outputGlbPath']}")


if __name__ == "__main__":
    main()
