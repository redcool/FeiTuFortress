/**
 * 统一驾驶输入采样器（复用 FTCommonTools/floating-joystick 通用模块）。
 * 原因：键盘 WASD/方向键与全屏浮动虚拟摇杆（PC 鼠标拖动 + 手机单指触屏）统一输出标准化驾驶方向。
 */
import { createFloatingJoystickListener } from '../../vendor/FTCommonTools/floating-joystick/FloatingJoystickListener.js';

export class InputController {
  /**
   * 绑定画布浮动摇杆与全局键盘监听。
   * @param {HTMLCanvasElement} canvasElement - 游戏画布元素。
   * @param {{ onTogglePause?: () => void, onQuickRestart?: () => void, onFirstInteraction?: () => void }} [callbacks] - 快捷回调。
   */
  constructor(canvasElement, callbacks = {}) {
    this.canvasElement = canvasElement;
    this.callbacks = callbacks;
    this.pressedKeys = new Set();

    this.joystick = createFloatingJoystickListener({
      element: canvasElement,
      maximumRadiusPixels: 54,
      deadZonePixels: 6,
      onInteractionStart: () => {
        this.callbacks.onFirstInteraction?.();
      },
    });

    this.bindKeyboardEvents();
  }

  /**
   * 绑定键盘移动与快捷键事件。
   * @returns {void}
   */
  bindKeyboardEvents() {
    globalThis.addEventListener('keydown', keyboardEvent => {
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(keyboardEvent.code)
      ) {
        keyboardEvent.preventDefault();
      }
      this.callbacks.onFirstInteraction?.();
      if (!keyboardEvent.repeat) {
        if (keyboardEvent.code === 'KeyP' || keyboardEvent.code === 'Escape') {
          this.callbacks.onTogglePause?.();
          return;
        }
        if (keyboardEvent.code === 'KeyR') {
          this.callbacks.onQuickRestart?.();
          return;
        }
        if (keyboardEvent.code === 'Space') {
          this.callbacks.onFireMissileSalvo?.();
          return;
        }
      }
      this.pressedKeys.add(keyboardEvent.code);
    });

    globalThis.addEventListener('keyup', keyboardEvent => {
      this.pressedKeys.delete(keyboardEvent.code);
    });

    globalThis.addEventListener('blur', () => {
      this.pressedKeys.clear();
      this.joystick.reset();
    });

    this.canvasElement.addEventListener('contextmenu', pointerEvent => {
      pointerEvent.preventDefault();
    });
  }

  /**
   * 采样本帧标准化驾驶输入（优先键盘，否则读取浮动摇杆向量）。
   * @returns {{ moveX: number, moveZ: number }} 驾驶方向快照。
   */
  sampleInputSnapshot() {
    const keyMoveX =
      (this.pressedKeys.has('KeyD') || this.pressedKeys.has('ArrowRight') ? 1 : 0) -
      (this.pressedKeys.has('KeyA') || this.pressedKeys.has('ArrowLeft') ? 1 : 0);
    const keyMoveZ =
      (this.pressedKeys.has('KeyS') || this.pressedKeys.has('ArrowDown') ? 1 : 0) -
      (this.pressedKeys.has('KeyW') || this.pressedKeys.has('ArrowUp') ? 1 : 0);

    const joystickState = this.joystick.getState();
    return {
      moveX: keyMoveX !== 0 ? keyMoveX : Number(joystickState.horizontal || 0),
      moveZ: keyMoveZ !== 0 ? keyMoveZ : Number(joystickState.vertical || 0),
    };
  }

  /**
   * 返回浮动虚拟摇杆当前的屏幕显示坐标，供 HUD 绘制视觉提示。
   * @returns {{ active: boolean, originX: number, originY: number, knobOffsetX: number, knobOffsetY: number }}
   */
  getJoystickVisualState() {
    const state = this.joystick.getState();
    return {
      active: Boolean(state.active),
      originX: Number(state.originX || 0),
      originY: Number(state.originY || 0),
      knobOffsetX: Number(state.knobOffsetX || 0),
      knobOffsetY: Number(state.knobOffsetY || 0),
    };
  }
}
