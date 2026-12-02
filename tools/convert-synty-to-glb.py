"""
Synty .unitypackage → GLB 批量提取与转换工具（零第三方依赖，调用本机 Blender 无头导出）。
原因：无需安装 Unity 编辑器，直接从已购 .unitypackage 中按清单精准解出核心 FBX 与贴图，
      转换为轻量化 GLB 放入本地 assets/models/（该目录已加入 .gitignore，不推送公开仓库）。
用法：python tools/convert-synty-to-glb.py
"""
import json
import shutil
import subprocess
import tarfile
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
TEMPORARY_EXTRACT_DIR = PROJECT_ROOT / "tmp" / "synty-extract"
OUTPUT_MODELS_DIR = PROJECT_ROOT / "assets" / "models"
BLENDER_WORKER_SCRIPT = PROJECT_ROOT / "tools" / "blender-fbx-to-glb.py"

MILITARY_PACKAGE = Path(
    r"F:\Assets\Assets\Synty Studios\Polygon\POLYGON - Military Pack v1.01.unitypackage"
)
APOCALYPSE_PACKAGE = Path(
    r"F:\Assets\Assets\Synty Studios\Polygon\POLYGON - APOCALYPSE PACK.unitypackage"
)
SCIFI_CITY_PACKAGE = Path(
    r"F:\Assets\Assets\Synty Studios\Polygon\POLYGON - Sci-Fi City Pack v1.18.unitypackage"
)
SCIFI_SPACE_PACKAGE = Path(
    r"F:\Assets\Assets\Synty Studios\Polygon\POLYGON - Sci-Fi Space Pack v1.07.unitypackage"
)

MILITARY_TEXTURE = "Assets/PolygonMilitary/Textures/PolygonMilitary_Texture_01_A.png"
APOCALYPSE_TEXTURE = "Assets/PolygonApocalypse/Textures/PolygonApocalypse_Texture_01_A.png"
SCIFI_CITY_TEXTURE = "Assets/PolygonSciFiCity/Textures/PolygonScifi_01_A.png"
SCIFI_SPACE_TEXTURE = "Assets/PolygonSciFiSpace/Textures/PolygonSciFiSpace_Texture_01_A.png"

ASSET_EXTRACTION_PLAN = [
    {
        "package": MILITARY_PACKAGE,
        "fbxAssetPath": "Assets/PolygonMilitary/Models/SM_Veh_Pickup_Technical_01.fbx",
        "textureAssetPath": MILITARY_TEXTURE,
        "outputFileName": "agency_jeep_light.glb",
        "rotateDegrees": 180.0,
    },
    {
        "package": MILITARY_PACKAGE,
        "fbxAssetPath": "Assets/PolygonMilitary/Models/SM_Veh_APC_Heavy_01.fbx",
        "textureAssetPath": MILITARY_TEXTURE,
        "outputFileName": "agency_armored_shield.glb",
        "rotateDegrees": 180.0,
    },
    {
        "package": MILITARY_PACKAGE,
        "fbxAssetPath": "Assets/PolygonMilitary/Models/SM_Veh_Helicopter_Transport_01.fbx",
        "textureAssetPath": MILITARY_TEXTURE,
        "outputFileName": "rescue_chopper.glb",
        "rotateDegrees": 180.0,
    },
    {
        "package": MILITARY_PACKAGE,
        "fbxAssetPath": "Assets/PolygonMilitary/Models/SM_Env_Helipad_01.fbx",
        "textureAssetPath": MILITARY_TEXTURE,
        "outputFileName": "extraction_pad.glb",
        "rotateDegrees": 0.0,
    },
    {
        "package": MILITARY_PACKAGE,
        "fbxAssetPath": "Assets/PolygonMilitary/Models/SM_Veh_Light_Tank_01.fbx",
        "textureAssetPath": MILITARY_TEXTURE,
        "outputFileName": "enemy_turret.glb",
        "rotateDegrees": 180.0,
    },
    {
        "package": MILITARY_PACKAGE,
        "fbxAssetPath": "Assets/PolygonMilitary/Models/SM_Veh_Radar_Tank_01.fbx",
        "textureAssetPath": MILITARY_TEXTURE,
        "outputFileName": "enemy_radar_spider.glb",
        "rotateDegrees": 180.0,
    },
    {
        "package": MILITARY_PACKAGE,
        "fbxAssetPath": "Assets/PolygonMilitary/Models/SM_Veh_Tank_USA_01.fbx",
        "textureAssetPath": MILITARY_TEXTURE,
        "outputFileName": "enemy_boss.glb",
        "rotateDegrees": 180.0,
    },
    {
        "package": MILITARY_PACKAGE,
        "fbxAssetPath": "Assets/PolygonMilitary/Models/SM_Bld_Tent_Sandbags_01.fbx",
        "textureAssetPath": MILITARY_TEXTURE,
        "outputFileName": "prison_camp.glb",
        "rotateDegrees": 0.0,
    },
    {
        "package": APOCALYPSE_PACKAGE,
        "fbxAssetPath": "Assets/PolygonApocalypse/Models/SM_Prop_Barrel_Warning_01.fbx",
        "textureAssetPath": APOCALYPSE_TEXTURE,
        "outputFileName": "explosive_barrel.glb",
        "rotateDegrees": 0.0,
    },
    {
        "package": APOCALYPSE_PACKAGE,
        "fbxAssetPath": "Assets/PolygonApocalypse/Models/SM_Prop_Barricade_Concrete_01.fbx",
        "textureAssetPath": APOCALYPSE_TEXTURE,
        "outputFileName": "obstacle_barricade.glb",
        "rotateDegrees": 0.0,
    },
    {
        "package": APOCALYPSE_PACKAGE,
        "fbxAssetPath": "Assets/PolygonApocalypse/Models/SM_Bld_Bunker_Wall_Container_x1_01.fbx",
        "textureAssetPath": APOCALYPSE_TEXTURE,
        "outputFileName": "obstacle_bunker.glb",
        "rotateDegrees": 0.0,
    },
    {
        "package": SCIFI_CITY_PACKAGE,
        "fbxAssetPath": "Assets/PolygonSciFiCity/Models/SM_Prop_Drone_Insect_01.fbx",
        "textureAssetPath": SCIFI_CITY_TEXTURE,
        "outputFileName": "enemy_hound.glb",
        "rotateDegrees": 180.0,
    },
    {
        "package": SCIFI_CITY_PACKAGE,
        "fbxAssetPath": "Assets/PolygonSciFiCity/Models/SM_Prop_Drone_01.fbx",
        "textureAssetPath": SCIFI_CITY_TEXTURE,
        "outputFileName": "enemy_gunner.glb",
        "rotateDegrees": 180.0,
    },
    {
        "package": SCIFI_SPACE_PACKAGE,
        "fbxAssetPath": "Assets/PolygonSciFiSpace/Models/SM_Prop_Turret_Large_01.fbx",
        "textureAssetPath": SCIFI_SPACE_TEXTURE,
        "outputFileName": "enemy_fortress_turret.glb",
        "rotateDegrees": 180.0,
    },
]


def extract_selected_paths(package_path: Path, required_paths: set[str]) -> dict[str, Path]:
    """按路径白名单从 .unitypackage 中提取目标文件至 tmp/synty-extract/。"""
    if not package_path.exists():
        raise FileNotFoundError(f"未找到 Synty 资产包: {package_path}")

    guid_to_asset_path: dict[str, str] = {}
    asset_members: dict[str, tarfile.TarInfo] = {}

    with tarfile.open(package_path, "r:*") as archive:
        for member in archive.getmembers():
            parts = member.name.strip("./").split("/")
            if len(parts) < 2:
                continue
            guid, entry_name = parts[0], parts[1]
            if entry_name == "pathname":
                stream = archive.extractfile(member)
                if stream is not None:
                    raw_path = stream.read().decode("utf-8", errors="ignore").strip().splitlines()[0]
                    if raw_path in required_paths:
                        guid_to_asset_path[guid] = raw_path
            elif entry_name == "asset":
                asset_members[guid] = member

        extracted_map: dict[str, Path] = {}
        for guid, asset_path in guid_to_asset_path.items():
            member = asset_members.get(guid)
            if member is None:
                continue
            destination = TEMPORARY_EXTRACT_DIR / Path(asset_path)
            destination.parent.mkdir(parents=True, exist_ok=True)
            source_stream = archive.extractfile(member)
            if source_stream is None:
                continue
            with destination.open("wb") as output_file:
                shutil.copyfileobj(source_stream, output_file)
            extracted_map[asset_path] = destination

    missing = required_paths - set(extracted_map.keys())
    if missing:
        raise FileNotFoundError(f"资产包 {package_path.name} 缺少文件: {sorted(missing)}")
    return extracted_map


def execute_conversion() -> None:
    """编排解包与 Blender 批量无头转换流程。"""
    blender_executable = shutil.which("blender")
    if not blender_executable:
        raise RuntimeError("未在 PATH 中找到 blender 可执行文件")

    TEMPORARY_EXTRACT_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT_MODELS_DIR.mkdir(parents=True, exist_ok=True)

    package_requirements: dict[Path, set[str]] = {}
    for entry in ASSET_EXTRACTION_PLAN:
        package_requirements.setdefault(entry["package"], set()).add(entry["fbxAssetPath"])
        package_requirements[entry["package"]].add(entry["textureAssetPath"])

    extracted_lookup: dict[str, Path] = {}
    for package_path, required_paths in package_requirements.items():
        print(f"正在从 {package_path.name} 提取 {len(required_paths)} 个原始文件...")
        extracted_lookup.update(extract_selected_paths(package_path, required_paths))

    blender_manifest = []
    for entry in ASSET_EXTRACTION_PLAN:
        blender_manifest.append(
            {
                "fbxPath": str(extracted_lookup[entry["fbxAssetPath"]]),
                "texturePath": str(extracted_lookup[entry["textureAssetPath"]]),
                "outputGlbPath": str(OUTPUT_MODELS_DIR / entry["outputFileName"]),
                "rotateDegrees": entry["rotateDegrees"],
            }
        )

    manifest_file = TEMPORARY_EXTRACT_DIR / "conversion-manifest.json"
    manifest_file.write_text(json.dumps(blender_manifest, indent=2), encoding="utf-8")

    print(f"调用 Blender 批量导出 {len(blender_manifest)} 个 GLB 模型...")
    completed = subprocess.run(
        [
            blender_executable,
            "--background",
            "--python",
            str(BLENDER_WORKER_SCRIPT),
            "--",
            str(manifest_file),
        ],
        check=False,
        capture_output=True,
        text=True,
    )
    if completed.returncode != 0:
        raise RuntimeError(f"Blender 转换失败:\n{completed.stdout}\n{completed.stderr}")

    for line in completed.stdout.splitlines():
        if "[GLB OK]" in line:
            print(line)

    print("全部 Synty 核心模型已转换至 assets/models/（已被 .gitignore 隔离）")


if __name__ == "__main__":
    execute_conversion()
