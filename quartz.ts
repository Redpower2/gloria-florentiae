import { loadQuartzConfig, loadQuartzLayout } from "./quartz/plugins/loader/config-loader"
import Infobox from "./quartz/components/Infobox"

const config = await loadQuartzConfig()
export default config

const layout = await loadQuartzLayout()
// The infobox is page-specific: it renders only when the current note has an
// `infobox:` object in its frontmatter. Keep it at the top of the right sidebar.
layout.defaults.right = [Infobox(), ...(layout.defaults.right ?? [])]
export { layout }
