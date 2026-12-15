import { common } from '@kit.AbilityKit';
import { preferences } from '@kit.ArkData';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { LoadOutcome, NestState } from '../model/Domain';
import { StateCodec } from '../core/StateCodec';

const DOMAIN = 0x0000;
const TAG = 'NestLightStorage';

export class StorageService {
  private static readonly STORE_NAME = 'nestlight_preferences';
  private static readonly STATE_KEY = 'nest_state';

  static async load(context: common.UIAbilityContext): Promise<LoadOutcome> {
    try {
      const store = await preferences.getPreferences(context, { name: StorageService.STORE_NAME });
      const stored = await store.get(StorageService.STATE_KEY, '');
      const raw = typeof stored === 'string' ? stored : '';
      return StateCodec.decode(raw);
    } catch (error) {
      hilog.error(DOMAIN, TAG, 'Failed to load state: %{public}s', JSON.stringify(error));
      return {
        state: StateCodec.decode('').state,
        restored: false,
        message: '读取本地数据失败，已使用初始状态'
      };
    }
  }

  static async save(context: common.UIAbilityContext, state: NestState): Promise<boolean> {
    try {
      const store = await preferences.getPreferences(context, { name: StorageService.STORE_NAME });
      await store.put(StorageService.STATE_KEY, StateCodec.encode(state));
      await store.flush();
      return true;
    } catch (error) {
      hilog.error(DOMAIN, TAG, 'Failed to save state: %{public}s', JSON.stringify(error));
      return false;
    }
  }
}
