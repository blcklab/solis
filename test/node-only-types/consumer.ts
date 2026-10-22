import { createLighting, type LightingDomTarget } from '@blcklab/solis';

const controller = createLighting({
  mode: 'system',
  dom: false,
});

const mode: 'auto' | 'system' | 'light' | 'dark' = controller.state.mode;
void mode;

const structuralTarget: LightingDomTarget = {
  setAttribute() {},
  removeAttribute() {},
  style: {
    setProperty() {},
    colorScheme: '',
  },
};
void structuralTarget;

controller.destroy();
