import { Theme } from '../common/Theme';

@Component
export struct EnvTile {
  @Prop glyph: string = '';
  @Prop label: string = '';
  @Prop value: string = '';
  @Prop unit: string = '';
  @Prop status: string = '';
  @Prop accent: string = Theme.FOREST;
  @Prop ratio: number = 0.3;

  build() {
    Column() {
      Row() {
        Text(this.glyph)
          .fontSize(11)
          .fontColor(Theme.CREAM)
          .textAlign(TextAlign.Center)
          .width(24)
          .height(24)
          .backgroundColor(this.accent)
          .borderRadius(12)
        Text(this.label)
          .fontSize(11)
          .fontColor(Theme.INK_SOFT)
          .fontWeight(FontWeight.Medium)
          .margin({ left: 7 })
        Blank()
        Text(this.status)
          .fontSize(10)
          .fontColor(this.accent)
          .fontWeight(FontWeight.Medium)
      }
      .width('100%')
      .alignItems(VerticalAlign.Center)

      Row() {
        Text(this.value)
          .fontSize(26)
          .fontWeight(FontWeight.Bold)
          .fontColor(Theme.INK)
        Text(this.unit)
          .fontSize(11)
          .fontColor(Theme.MUTED)
          .margin({ left: 4, bottom: 4 })
      }
      .width('100%')
      .alignItems(VerticalAlign.Bottom)
      .margin({ top: 5 })

      Stack({ alignContent: Alignment.Start }) {
        Row()
          .width('100%')
          .height(4)
          .borderRadius(2)
          .backgroundColor('#EEE6D8')
        Row()
          .width(`${Math.round(this.ratio * 100)}%`)
          .height(4)
          .borderRadius(2)
          .backgroundColor(this.accent)
      }
      .width('100%')
      .height(4)
      .margin({ top: 9 })
    }
    .width('100%')
    .padding(14)
    .alignItems(HorizontalAlign.Start)
    .backgroundColor(Theme.SURFACE)
    .borderRadius(22)
    .shadow({ radius: 14, color: '#0C1B2B25', offsetX: 0, offsetY: 6 })
  }
}
