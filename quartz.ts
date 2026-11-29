import { loadQuartzConfig, loadQuartzLayout } from "./quartz/plugins/loader/config-loader"
import Infobox from "./quartz/components/Infobox"
import MobileOnly from "./quartz/components/MobileOnly"
import DesktopOnly from "./quartz/components/DesktopOnly"

const config = await loadQuartzConfig()
export default config

const baseLayout = await loadQuartzLayout()
const layout = await loadQuartzLayout({
  defaults: {
    right: [
      DesktopOnly(Infobox()),
      ...(baseLayout.defaults.right ?? []),
    ],
  },
  byPageType: {
    content: {
      pageBody: MobileOnly(Infobox()),
    },
  },
})

export { layout }
