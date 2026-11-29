import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { FilePath, pathToRoot, slugifyFilePath } from "../util/path"

type InfoboxImage = {
  label?: string
  image?: string
  caption?: string
}

type InfoboxData = {
  title?: string
  supertitle?: string
  subtitle?: string
  fields?: Array<Record<string, unknown>>
  images?: InfoboxImage[]
  image?: string
  caption?: string
  tags?: string[]
  showTags?: boolean
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined) return ""
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value)
  }
  if (Array.isArray(value)) return value.map(displayValue).filter(Boolean).join(", ")
  return JSON.stringify(value)
}

function normalizeImagePath(value: string): string {
  return value
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/^\/+/, "")
    .split("/")
    .filter((segment) => segment && segment !== ".")
    .reduce<string[]>((parts, segment) => {
      if (segment === "..") parts.pop()
      else parts.push(segment)
      return parts
    }, [])
    .join("/")
}

function imageSource(
  value: string,
  fileData: QuartzComponentProps["fileData"],
  allFiles: FilePath[],
): string {
  const trimmed = value.trim()
  const wikiLink = trimmed.match(/^!?\[\[([^\]|]+)(?:\|[^\]]*)?\]\]$/)
  const markdownImage = trimmed.match(/^!?\[[^\]]*\]\(([^)]+)\)$/)
  const source = (wikiLink?.[1] ?? markdownImage?.[1] ?? trimmed).trim()

  if (/^(https?:|data:|blob:)/i.test(source)) return source

  let decoded = source
  try {
    decoded = decodeURIComponent(source)
  } catch {
    // Keep the original path when it contains malformed percent escapes.
  }

  const rawPath = decoded.replace(/\\/g, "/").replace(/^\/+/, "")
  const sourcePath = normalizeImagePath(rawPath)
  const pagePath = normalizeImagePath(fileData.relativePath ?? "")
  const pageDirectory = pagePath.includes("/") ? pagePath.slice(0, pagePath.lastIndexOf("/")) : ""
  const hasDirectory = rawPath.includes("/")
  const isRelativeTraversal = rawPath.startsWith("../") || rawPath.startsWith("./")
  const localPath = normalizeImagePath(`${pageDirectory}/${rawPath}`)
  const candidates = allFiles
    .filter((file) => !file.toLowerCase().endsWith(".md"))
    .map((file) => normalizeImagePath(file))

  // Obsidian-style resolution: relative to the current note first, then vault root.
  const preferredPaths = source.startsWith("/")
    ? [sourcePath]
    : isRelativeTraversal
      ? [localPath, sourcePath]
      : hasDirectory
        ? [sourcePath, localPath]
        : [localPath, sourcePath]

  let match = preferredPaths
    .map((candidate) => candidates.find((file) => file === candidate))
    .find((candidate): candidate is string => candidate !== undefined)

  // Fall back to a case-insensitive path match, then search the whole vault by filename.
  if (!match) {
    const lowerPreferred = preferredPaths.map((candidate) => candidate.toLowerCase())
    match = candidates.find((file) => lowerPreferred.includes(file.toLowerCase()))
  }
  if (!match) {
    const filename = sourcePath.split("/").pop()?.toLowerCase()
    const matches = candidates.filter((file) => file.split("/").pop()?.toLowerCase() === filename)
    match = matches.find((file) => file.startsWith(`${pageDirectory}/`)) ?? matches[0]
  }

  // Quartz publishes assets using slugifyFilePath; use that exact output path so
  // case, spaces, and other slug transformations match the generated filename.
  if (match) {
    const publishedPath = String(slugifyFilePath(match as FilePath))
    const encodedPath = publishedPath.split("/").map(encodeURIComponent).join("/")
    return `${pathToRoot(fileData.slug ?? "index")}${encodedPath}`
  }

  // Keep explicit site-root paths usable when the asset is outside the content vault.
  if (source.startsWith("/")) {
    return `/${sourcePath.split("/").map(encodeURIComponent).join("/")}`
  }
  return `${pathToRoot(fileData.slug ?? "index")}${sourcePath.split("/").map(encodeURIComponent).join("/")}`
}

const Infobox: QuartzComponent = ({ fileData, ctx }: QuartzComponentProps) => {
  const raw = fileData.frontmatter?.infobox
  if (!isRecord(raw)) return null

  const data = raw as InfoboxData
  const title = data.title ?? displayValue(fileData.frontmatter?.title)
  const images: InfoboxImage[] = Array.isArray(data.images)
    ? data.images.filter((entry): entry is InfoboxImage => isRecord(entry) && typeof entry.image === "string")
    : typeof data.image === "string"
      ? [{ image: data.image, caption: data.caption }]
      : []
  const tags = Array.isArray(data.tags)
    ? data.tags.map(displayValue).filter(Boolean)
    : Array.isArray(fileData.frontmatter?.tags)
      ? fileData.frontmatter.tags.map(displayValue).filter(Boolean)
      : []

  return (
    <aside class="gf-infobox-panel" aria-label={`Infobox${title ? `: ${title}` : ""}`}>
      <div class="gf-infobox-card">
        {data.supertitle && <div class="gf-infobox-supertitle">{data.supertitle}</div>}
        {title && <div class="gf-infobox-title">{title}</div>}
        {data.subtitle && <div class="gf-infobox-subtitle">{data.subtitle}</div>}

        {images.map((entry, index) => (
          <figure class="gf-infobox-image" key={`${entry.image}-${index}`}>
            <img
              src={imageSource(entry.image!, fileData, ctx.allFiles)}
              alt={entry.caption || entry.label || title}
              loading="lazy"
            />
            {entry.caption && <figcaption class="gf-infobox-caption">{entry.caption}</figcaption>}
            {!entry.caption && entry.label && <figcaption class="gf-infobox-caption">{entry.label}</figcaption>}
          </figure>
        ))}

        {Array.isArray(data.fields) && data.fields.length > 0 && (
          <div class="gf-infobox-fields">
            {data.fields.map((field, index) => {
              if (!isRecord(field)) return null
              if (typeof field.section === "string") {
                return <div class="gf-infobox-section" key={`section-${index}`}>{field.section}</div>
              }
              const entries = Object.entries(field)
              if (entries.length === 0) return null
              return entries.map(([label, value]) => (
                <div class="gf-infobox-row" key={`${index}-${label}`}>
                  <div class="gf-infobox-label">{label}</div>
                  <div class="gf-infobox-value">{displayValue(value)}</div>
                </div>
              ))
            })}
          </div>
        )}

        {data.showTags && tags.length > 0 && (
          <div class="gf-infobox-tags">
            {tags.map((tag) => <span class="gf-infobox-tag" key={tag}>{tag}</span>)}
          </div>
        )}
      </div>
    </aside>
  )
}

Infobox.css = `
.gf-infobox-panel {
  width: 100%;
  max-width: 300px;
  margin: 0 0 1rem;
  color: var(--dark);
  font-size: 0.9rem;
  line-height: 1.5;
}
.gf-infobox-card {
  width: 100%;
  overflow: hidden;
  border: 1px solid var(--lightgray);
  border-radius: 10px;
  background: var(--light);
}
.gf-infobox-supertitle,
.gf-infobox-subtitle {
  padding: 0.55rem 0.8rem;
  color: var(--darkgray);
  text-align: center;
  font-style: italic;
  border-bottom: 1px solid var(--lightgray);
}
.gf-infobox-title {
  padding: 0.7rem 0.8rem;
  text-align: center;
  font-size: 1.15rem;
  font-weight: 700;
  border-bottom: 1px solid var(--lightgray);
}
.gf-infobox-image {
  margin: 0;
  padding: 0.75rem;
  text-align: center;
  border-bottom: 1px solid var(--lightgray);
}
.gf-infobox-image img {
  display: block;
  max-width: 100%;
  max-height: 360px;
  width: auto;
  height: auto;
  margin: 0 auto;
  border-radius: 5px;
  object-fit: contain;
}
.gf-infobox-caption {
  margin-top: 0.4rem;
  color: var(--darkgray);
  font-size: 0.82rem;
  font-style: italic;
}
.gf-infobox-section {
  padding: 0.4rem 0.7rem;
  background: var(--lightgray);
  color: var(--darkgray);
  text-align: center;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  font-size: 0.76rem;
  font-weight: 700;
}
.gf-infobox-row {
  display: grid;
  grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
  gap: 0.55rem;
  padding: 0.5rem 0.7rem;
  border-top: 1px solid var(--lightgray);
}
.gf-infobox-label {
  font-weight: 650;
  overflow-wrap: anywhere;
}
.gf-infobox-value {
  text-align: right;
  overflow-wrap: anywhere;
}
.gf-infobox-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  padding: 0.65rem;
  border-top: 1px solid var(--lightgray);
}
.gf-infobox-tag {
  padding: 0.12rem 0.5rem;
  border-radius: 999px;
  background: var(--highlight);
  font-size: 0.8rem;
}
@media (max-width: 800px) {
  .gf-infobox-panel { max-width: none; }
}
`

export default (() => Infobox) satisfies QuartzComponentConstructor
