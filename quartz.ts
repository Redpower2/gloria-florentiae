import { loadQuartzConfig, loadQuartzLayout } from "./quartz/plugins/loader/config-loader"
import Infobox from "./quartz/components/Infobox"

const config = await loadQuartzConfig()
export default config

// Read the configured layout, then apply the override through the loader.
// The second call updates the same layout object already held by PageTypeDispatcher.
const baseLayout = await loadQuartzLayout()
const layout = await loadQuartzLayout({
  defaults: {
    right: [Infobox(), ...(baseLayout.defaults.right ?? [])],
  },
})

export { layout }
