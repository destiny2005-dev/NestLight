import { SceneAction, SceneSpec } from '../model/Domain';

function action(deviceId: string, power: boolean, value: number, colorTemp: number): SceneAction {
  return { deviceId: deviceId, power: power, value: value, colorTemp: colorTemp };
}

function scenes(): SceneSpec[] {
  return [
    {
      id: 'focus',
      name: '专注',
      subtitle: '把光调到刚刚好',
      glyph: '读',
      accent: '#E8DEC9',
      ink: '#1D382D',
      actions: [
        action('light', true, 80, 4200),
        action('ac', true, 25, 0),
        action('curtain', true, 45, 0),
        action('humidifier', true, 2, 0),
        action('fan', false, 2, 0)
      ]
    },
    {
      id: 'sleep',
      name: '安睡',
      subtitle: '把夜晚交给安静',
      glyph: '眠',
      accent: '#253C4C',
      ink: '#F6F0E2',
      actions: [
        action('light', false, 0, 2700),
        action('ac', true, 27, 0),
        action('curtain', false, 0, 0),
        action('humidifier', true, 1, 0),
        action('fan', false, 2, 0)
      ]
    },
    {
      id: 'away',
      name: '离寝',
      subtitle: '一键收束所有设备',
      glyph: '离',
      accent: '#DCE7DF',
      ink: '#203B32',
      actions: [
        action('light', false, 0, 2700),
        action('ac', false, 25, 0),
        action('curtain', false, 0, 0),
        action('humidifier', false, 2, 0),
        action('fan', false, 2, 0)
      ]
    },
    {
      id: 'wake',
      name: '苏醒',
      subtitle: '让清晨慢慢亮起来',
      glyph: '醒',
      accent: '#F2D6A0',
      ink: '#4E3822',
      actions: [
        action('light', true, 65, 3500),
        action('ac', true, 26, 0),
        action('curtain', true, 100, 0),
        action('humidifier', true, 2, 0),
        action('fan', false, 2, 0)
      ]
    }
  ];
}

export const SCENES: SceneSpec[] = scenes();

export function findScene(sceneId: string): SceneSpec | null {
  for (let index = 0; index < SCENES.length; index += 1) {
    if (SCENES[index].id === sceneId) {
      return SCENES[index];
    }
  }
  return null;
}
