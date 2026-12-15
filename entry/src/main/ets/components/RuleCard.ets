import { Theme } from '../common/Theme';

@Component
export struct RuleCard {
  @Prop name: string = '';
  @Prop ruleEnabled: boolean = true;
  @Prop priorityText: string = '';
  @Prop priorityColor: string = Theme.SAGE;
  @Prop conditionText: string = '';
  @Prop actionText: string = '';
  @Prop metaText: string = '';
  @Prop lastFiredText: string = '';
  onToggle: (enabled: boolean) => void = (enabled: boolean) => {
  };
  onEdit: () => void = () => {
  };

  build() {
    Column() {
      Row() {
        Text(this.priorityText)
          .fontSize(10)
          .fontWeight(FontWeight.Bold)
          .fontColor('#FFFFFF')
          .textAlign(TextAlign.Center)
          .width(22)
          .height(22)
          .backgroundColor(this.priorityColor)
          .borderRadius(7)
        Text(this.name)
          .fontSize(16)
          .fontWeight(FontWeight.Bold)
          .fontColor(Theme.INK)
          .margin({ left: 9 })
          .layoutWeight(1)
          .maxLines(1)
          .textOverflow({ overflow: TextOverflow.Ellipsis })
        Toggle({ type: ToggleType.Switch, isOn: this.ruleEnabled })
          .selectedColor(Theme.FOREST)
          .width(44)
          .height(26)
          .onChange((isOn: boolean) => {
            this.onToggle(isOn);
          })
      }
      .width('100%')
      .alignItems(VerticalAlign.Center)

      Text(this.metaText)
        .fontSize(10)
        .fontColor(Theme.MUTED)
        .margin({ top: 6, left: 31 })

      Row() {
        Text('IF')
          .fontSize(9)
          .fontWeight(FontWeight.Bold)
          .fontColor(Theme.MUTED)
          .letterSpacing(1)
          .width(34)
        Text(this.conditionText)
          .fontSize(12)
          .fontColor(Theme.INK_SOFT)
          .lineHeight(18)
          .layoutWeight(1)
      }
      .width('100%')
      .alignItems(VerticalAlign.Top)
      .margin({ top: 13 })

      Row() {
        Text('THEN')
          .fontSize(9)
          .fontWeight(FontWeight.Bold)
          .fontColor(Theme.MUTED)
          .letterSpacing(1)
          .width(34)
        Text(this.actionText)
          .fontSize(12)
          .fontColor(Theme.INK_SOFT)
          .lineHeight(18)
          .layoutWeight(1)
      }
      .width('100%')
      .alignItems(VerticalAlign.Top)
      .margin({ top: 5 })

      Row()
        .width('100%')
        .height(1)
        .backgroundColor(Theme.LINE)
        .margin({ top: 13, bottom: 10 })

      Row() {
        Text(this.lastFiredText)
          .fontSize(10)
          .fontColor(Theme.MUTED)
        Blank()
        Text('编辑规则 ›')
          .fontSize(11)
          .fontWeight(FontWeight.Medium)
          .fontColor(Theme.FOREST)
          .onClick(() => {
            this.onEdit();
          })
      }
      .width('100%')
    }
    .width('100%')
    .padding(16)
    .alignItems(HorizontalAlign.Start)
    .backgroundColor(Theme.SURFACE)
    .borderRadius(24)
    .margin({ bottom: 12 })
    .shadow({ radius: 13, color: '#0A1B2B25', offsetX: 0, offsetY: 5 })
  }
}
