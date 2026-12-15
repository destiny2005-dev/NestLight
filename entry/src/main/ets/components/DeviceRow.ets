import { Theme } from '../common/Theme';

@Component
export struct DeviceRow {
  @Prop glyph: string = '';
  @Prop name: string = '';
  @Prop room: string = '';
  @Prop summary: string = '';
  @Prop accent: string = Theme.FOREST;
  @Prop isOn: boolean = false;
  onTap: () => void = () => {
  };

  build() {
    Row() {
      Text(this.glyph)
        .fontSize(16)
        .fontWeight(FontWeight.Medium)
        .fontColor(this.isOn ? this.accent : '#A7B0AA')
        .textAlign(TextAlign.Center)
        .width(42)
        .height(42)
        .backgroundColor(this.isOn ? '#F5EDDD' : '#F0ECE4')
        .borderRadius(21)
      Column() {
        Text(this.name)
          .fontSize(15)
          .fontWeight(FontWeight.Medium)
          .fontColor(Theme.INK)
        Text(this.room)
          .fontSize(10)
          .fontColor(Theme.MUTED)
          .margin({ top: 3 })
      }
      .alignItems(HorizontalAlign.Start)
      .margin({ left: 12 })
      .layoutWeight(1)
      Column() {
        Text(this.summary)
          .fontSize(11)
          .fontColor(this.isOn ? Theme.INK_SOFT : Theme.MUTED)
          .maxLines(1)
        Text('调节 ›')
          .fontSize(10)
          .fontColor(Theme.MUTED)
          .margin({ top: 4 })
      }
      .alignItems(HorizontalAlign.End)
    }
    .width('100%')
    .padding({ left: 12, right: 14, top: 12, bottom: 12 })
    .backgroundColor(Theme.SURFACE)
    .borderRadius(22)
    .margin({ bottom: 10 })
    .onClick(() => {
      this.onTap();
    })
  }
}
