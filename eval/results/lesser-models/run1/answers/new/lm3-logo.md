**Direction:** a wheel with a ridge rising inside it. The ring is the bike wheel, and the orange chevron is the ridge of the name, with a hub dot at its base. I chose it over a plain wrench or gear because it is specific to a bike co-op and survives at 16px. Colors are forest green `#2a7b50` (5.2:1 on white, 3.1:1 on `#111111`) and warm orange `#c85a32` (4.2:1 on white, 3.8:1 on `#111111`).

I checked the files by reading the source, not by rasterizing them.

**logo.svg**
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 64" role="img" aria-label="Ridgeback Bike Co-op">
  <circle cx="32" cy="32" r="22" fill="none" stroke="#2a7b50" stroke-width="9"/>
  <polyline points="23,40 32,28 41,40" fill="none" stroke="#c85a32" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
  <circle cx="32" cy="43" r="3.5" fill="#2a7b50"/>
  <text x="78" y="41" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="26" font-weight="700" fill="#2a7b50">Ridgeback Bike Co-op</text>
</svg>
```

**logo-reversed.svg**
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 64" role="img" aria-label="Ridgeback Bike Co-op">
  <circle cx="32" cy="32" r="22" fill="none" stroke="#f7f5f0" stroke-width="9"/>
  <polyline points="23,40 32,28 41,40" fill="none" stroke="#d97724" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
  <circle cx="32" cy="43" r="3.5" fill="#f7f5f0"/>
  <text x="78" y="41" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="26" font-weight="700" fill="#f7f5f0">Ridgeback Bike Co-op</text>
</svg>
```

**logo-mono.svg**
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 64" role="img" aria-label="Ridgeback Bike Co-op">
  <circle cx="32" cy="32" r="22" fill="none" stroke="#111111" stroke-width="9"/>
  <polyline points="23,40 32,28 41,40" fill="none" stroke="#111111" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
  <circle cx="32" cy="43" r="3.5" fill="#111111"/>
  <text x="78" y="41" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="26" font-weight="700" fill="#111111">Ridgeback Bike Co-op</text>
</svg>
```

**mark.svg**
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Ridgeback Bike Co-op">
  <circle cx="32" cy="32" r="22" fill="none" stroke="#2a7b50" stroke-width="9"/>
  <polyline points="23,40 32,28 41,40" fill="none" stroke="#c85a32" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
  <circle cx="32" cy="43" r="3.5" fill="#2a7b50"/>
</svg>
```

**Checks (by reading the source):**
- All four files have a square or wide `viewBox`, no filters, gradients, or external links.
- The mark is three elements, with the ring at about 83% of the square and 9-unit structural stroke.
- The name is set in a full font stack and spelled exactly as given. The mark itself has no `<text>`.
- Green and orange both clear 3:1 on `#ffffff` and `#111111`.
- The mono file uses one ink, `#111111`.

**Not verified:** I did not rasterize at 16px, so the hub dot and the 7-unit chevron stroke are untested at that size. The name uses a system font stack, so its width depends on the viewer's fonts. If you want a fixed wordmark, I can convert the text to paths.
