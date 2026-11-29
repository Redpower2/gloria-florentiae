
import { loadQuartzConfig, loadQuartzLayout } from "./quartz/plugins/loader/config-loader"
import Infobox from "./quartz/components/Infobox"

const config = await loadQuartzConfig()
export default config

// Load the current layout.
const baseLayout = await loadQuartzLayout()

// Add the Infobox to the right sidebar and apply
// the override to Quartz's active layout.
const layout = await loadQuartzLayout({
  defaults: {
    right: [Infobox(), ...(baseLayout.defaults.right ?? [])],
  },
})

export { layout }