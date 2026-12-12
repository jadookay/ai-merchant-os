# AIBOSX Development Brand Standard

![AIBOSX — Boss Your Business](../preview-live/assets/aibosx-logo.webp)

**Brand:** AIBOSX  
**Campaign slogan:** Boss Your Business  
**Product promise:** Smarter Business. Greater Impact.  
**AI companion:** Shericeri — Your AI Business Companion

## Official visual identity
- Primary background: midnight / royal navy blue, matching the supplied master logo.
- Primary accent: gold.
- Supporting text: white.
- Keep the official logo's proportions; never stretch, recolor, redraw or crop the emblem/wordmark.
- Use the supplied logo asset at `preview-live/assets/aibosx-logo.webp` for the current preview application and development documentation.
- Keep the logo visible on application sign-in, onboarding and main navigation surfaces.
- Pre-cache local brand assets in the service worker so offline use does not remove the identity.

## Naming rules
- Customer-facing product name: **AIBOSX**.
- Expand in explanatory copy as **AI-powered Business Operating System** where useful.
- **Shericeri** remains the name of the AI Business Companion; do not rename it.
- Do not use “AIBOS” as the visible product name.
- Preserve existing technical identifiers, database names, API fields, Supabase objects, migration history and repository identifiers unless a separately reviewed compatibility migration is approved. Branding changes must not silently rename backend contracts.

## Development deliverables
Every new AIBOSX-facing screen, document, demo, release note, proposal and presentation should use the official logo and current product name. For technical documents, place the logo near the title; for compact interfaces, use the provided logo image with contain sizing and sufficient clear space.

## Scope of this change
The current implementation applies the supplied logo to the isolated preview's sign-in, onboarding and main navigation, updates its visible product name and installable preview manifest, and caches the logo for offline use. Production and backend identifiers are intentionally unchanged.
