import { Theme } from '../common/Theme';

@Component
export struct PillChip {
  @Prop label: string = '';
  @Prop selected: boolean = false;
  @Prop compact: boolean = false;
  onTap: () => void = () => {
  };

  build() {
    Text(this.label)
      .fontSize(this.compact ? 11 : 12)
      .fontWeight(this.selected ? FontWeight.Bold : FontWeight.Regular)
      .fontColor(this.selected ? Theme.CREAM : Theme.INK_SOFT)
      .backgroundColor(this.selected ? Theme.FOREST : '#EFE8DB')
      .borderRadius(20)
      .padding({
        left: this.compact ? 9 : 13,
        right: this.compact ? 9 : 13,
        top: this.compact ? 5 : 8,
        bottom: this.compact ? 5 : 8
      })
      .margin({ right: 4, bottom: 4 })
      .onClick(() => {
        this.onTap();
      })
  }
}
