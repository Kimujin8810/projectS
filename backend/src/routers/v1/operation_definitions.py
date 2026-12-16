"""API metadata and controller mappings for image operations."""

from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class OperationDefinition:
    type: str
    label: str
    inputs: tuple[dict[str, Any], ...]
    outputs: tuple[dict[str, Any], ...]
    params: dict[str, dict[str, Any]]
    controller_operation: str
    aliases: tuple[str, ...] = ()

    def to_api_dict(self) -> dict[str, Any]:
        return {
            "type": self.type,
            "label": self.label,
            "inputs": [dict(port) for port in self.inputs],
            "outputs": [dict(port) for port in self.outputs],
            "params": {name: dict(spec) for name, spec in self.params.items()},
        }


IMAGE_INPUTS = ({"id": "input", "label": "画像", "dataType": "image", "required": True},)
OPERATIONS: dict[str, OperationDefinition] = {}
ALIASES: dict[str, str] = {}


def register_operation(definition: OperationDefinition) -> None:
    """Register API metadata and its operation name used by controller.py."""
    names = (definition.type, *definition.aliases)
    if any(name in OPERATIONS or name in ALIASES for name in names):
        raise ValueError(f"Operation name or alias is already registered: {names}")
    OPERATIONS[definition.type] = definition
    for alias in definition.aliases:
        ALIASES[alias] = definition.type


def get_operation(operation_type: str) -> OperationDefinition | None:
    return OPERATIONS.get(ALIASES.get(operation_type, operation_type))


def list_operations() -> list[dict[str, Any]]:
    return [operation.to_api_dict() for operation in OPERATIONS.values()]


def _register(
    operation_type: str,
    label: str,
    output_label: str,
    controller_operation: str,
    params: dict[str, dict[str, Any]] | None = None,
    aliases: tuple[str, ...] = (),
) -> None:
    register_operation(
        OperationDefinition(
            type=operation_type,
            label=label,
            inputs=IMAGE_INPUTS,
            outputs=({"id": "image", "label": output_label, "dataType": "image"},),
            params=params or {},
            controller_operation=controller_operation,
            aliases=aliases,
        )
    )


_register(
    "threshold", "二値化", "二値化画像", "binarize",
    {"threshold": {"type": "integer", "label": "閾値", "min": 0, "max": 255, "default": 128}},
    ("binarize",),
)
_register("edge_extraction", "エッジ抽出", "エッジ画像", "edgeExtraction", aliases=("edgeExtraction",))
_register("grayscale", "グレースケール", "グレースケール画像", "grayscale")
_register(
    "contrast", "コントラスト強調", "コントラスト画像", "contrast",
    {"ratio": {"type": "number", "label": "倍率（%）", "min": 0, "max": 200, "default": 100}},
)
_register(
    "rotate_hue", "色相回転", "色相回転画像", "rotateHue",
    {"angle": {"type": "number", "label": "回転角度（度）", "min": -360, "max": 360, "default": 0}},
    ("rotateHue",),
)
_register(
    "adjust_saturation", "彩度調整", "彩度調整画像", "adjustSaturation",
    {"percentage": {"type": "number", "label": "彩度（%）", "min": 0, "max": 200, "default": 100}},
    ("adjustSaturation",),
)
_register(
    "adjust_lightness", "明度調整", "明度調整画像", "adjustLightness",
    {"percentage": {"type": "number", "label": "明度（%）", "min": 0, "max": 200, "default": 100}},
    ("adjustLightness",),
)
_register("bgr_to_hls", "BGRからHLSへ変換", "HLS画像", "bgrToHls", aliases=("bgrToHls",))
_register("hls_to_bgr", "HLSからBGRへ変換", "BGR画像", "hlsToBgr", aliases=("hlsToBgr",))
_register(
    "hough_transform", "ハフ変換", "直線検出画像", "houghTransform",
    {
        "rho": {"type": "integer", "label": "距離分解能", "min": 1, "max": 100, "default": 1},
        "theta": {"type": "integer", "label": "角度分解能（度）", "min": 1, "max": 180, "default": 1},
        "threshold": {"type": "integer", "label": "投票しきい値", "min": 0, "max": 200, "default": 10},
        "minLineLength": {"type": "integer", "label": "最小線分長", "min": 0, "max": 1000, "default": 10},
        "maxLineGap": {"type": "integer", "label": "最大線分間隔", "min": 0, "max": 100, "default": 10},
    },
    aliases=("houghTransform",),
)
_register(
    "labeling", "ラベリング", "ラベリング画像", "labeling",
    {
        "threshold": {"type": "integer", "label": "近接色のしきい値", "min": 0, "max": 100, "default": 10},
    },
)
_register(
    "affine_transform", "アフィン変換", "アフィン変換画像", "affineTransform",
    {
        "scale_percent": {"type": "integer", "label": "拡大率（%）", "min": 1, "max": 200, "default": 100},
        "angle": {"type": "integer", "label": "回転角度（度）", "min": -360, "max": 360, "default": 0},
        "tx": {"type": "integer", "label": "水平方向の移動量", "min": -200, "max": 200, "default": 0},
        "ty": {"type": "integer", "label": "垂直方向の移動量", "min": -200, "max": 200, "default": 0},
    },
    aliases=("affineTransform",),
)
_register(
    "gaussian_blur", "ガウシアンブラー", "ぼかし画像", "gaussianBlur",
    {
        "blur_amount": {"type": "integer", "label": "ぼかし量", "min": 0, "max": 100, "default": 10},
    },
    aliases=("gaussianBlur",),
)
