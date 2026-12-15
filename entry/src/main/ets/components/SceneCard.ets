import { Theme } from '../common/Theme';

@Component
export struct SceneCard {
  @Prop name: string = '';
  @Prop subtitle: string = '';
  @Prop glyph: string = '';
  @Prop accent: string = Theme.SURFACE_ALT;
  @Prop ink: string = Theme.INK;
  @Prop active: boolean = false;
  onTap: () => void = () => {
  };

  build() {
    Column() {
      Row() {
        Text(this.glyph)
          .fontSize(20)
          .fontWeight(FontWeight.Bold)
          .fontColor(this.ink)
          .textAlign(TextAlign.Center)
          .width(46)
          .height(46)
          .backgroundColor('#2AFFFFFF')
          .borderRadius(23)
        Blank()
        if (this.active) {
          Text('NOW')
            .fontSize(8)
            .fontWeight(FontWeight.Bold)
            .fontColor(this.ink)
            .letterSpacing(1.1)
            .padding({ left: 6, right: 6, top: 3, bottom: 3 })
            .backgroundColor('#2EFFFFFF')
            .borderRadius(10)
        }
      }
      .width('100%')
      .alignItems(VerticalAlign.Top)

      Blank()

      Text(this.name)
        .fontSize(20)
        .fontWeight(FontWeight.Bold)
        .fontColor(this.ink)
      Text(this.subtitle)
        .fontSize(10)
        .fontColor(this.ink)
        .opacity(0.68)
        .margin({ top: 3 })
        .maxLines(1)
        .textOverflow({ overflow: TextOverflow.Ellipsis })
    }
    .width(138)
    .height(146)
    .padding(15)
    .alignItems(HorizontalAlign.Start)
    .backgroundColor(this.accent)
    .borderRadius(26)
    .borderWidth(this.active ? 2 : 0)
    .borderColor(this.ink)
    .margin({ right: 10 })
    .onClick(() => {
      this.onTap();
    })
  }
}
