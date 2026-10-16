# Terra

Every earthquake recorded on Earth, live, on a WebGL globe.

Terra pulls the USGS real-time seismic feed and plots each event on a dot-matrix
globe. Markers are sized by magnitude, can be coloured by magnitude or depth,
and notable quakes emit expanding ripples. A real sunlight terminator sweeps the
surface with city lights on the night side, and an animated timeline reconstructs
the selected period while illuminated tectonic boundaries explain why seismic
events cluster where they do. Story mode narrates the strongest recent events on
a guided camera tour. The feed re-fetches every two minutes.

## Run it

The page loads ES modules and an image, so it needs to be served over HTTP
rather than opened as a `file://` URL.

```bash
python -m http.server 8888
# then open http://127.0.0.1:8888/projects/terra/
```

Requires WebGL and an internet connection (the data comes from
`earthquake.usgs.gov`).

## Controls

| Action | Result |
| --- | --- |
| Drag | Rotate the globe |
| Scroll | Zoom |
| Hover a marker | Magnitude, place, depth, and time |
| Click a marker | Cinematically flies to the event and opens its detail card |
| Compare with another earthquake | Pins the selected event, then compares it with a second globe point or list choice; both are named by place on the globe |
| Range buttons | Switch between 24 hours, 7 days, 30 days, and significant events |
| Play / scrub timeline | Reconstruct the selected period chronologically |
| Display | Panel holding colour mode, tectonic plates, sunlight, quake clusters, felt intensity, and sound; the button badge counts what is on |
| Share | Panel with the canonical link, a copy button, and a summary of what the link reopens |
| Story | Auto-tour the strongest events with narration (`Esc` exits) |
| Filter or `/` | Search countries; filter events by magnitude, depth, or tsunami flag |

The three panels are mutually exclusive: opening one closes the others, and `Esc`
or a click outside dismisses whichever is open.

Auto-rotation stops the first time you drag.

## How it works

**Data.** `js/quakes.js` fetches a USGS GeoJSON summary feed and normalises it
into flat records. The feed is public, CORS-enabled, and needs no API key.
Malformed features are skipped rather than allowed to break the render.

**The globe.** There is no Earth texture. `buildLandDots` distributes ~46,000
candidate points across a Fibonacci sphere, converts each one back to a
latitude/longitude pair, and samples an equirectangular land mask to decide
whether that point is over land. Roughly 13,000 survive and are drawn as a
single `THREE.Points` cloud. The mask's polarity is detected from the image
itself: oceans cover about 71% of the surface, so whichever tone dominates is
water.

**Markers.** All events render in one draw call as a `THREE.Points` cloud with a
custom shader. Marker size is stored as a *world-space diameter* and converted
to pixels in the vertex shader using the projection's own scale factor, so
markers hold a stable on-screen size no matter the viewport or zoom. Magnitude
and depth colours are both stored per point, then smoothly blended by a shader
uniform. Ripples are a second point cloud whose fragment shader draws an
expanding ring from a per-point phase offset, which keeps the animation entirely
on the GPU.

**Timeline.** Every event receives a normalised timestamp attribute. Playback
changes one shader uniform rather than rebuilding geometry every frame; the
vertex shader hides events beyond the current time. Picking applies the same
cutoff on the CPU so invisible future events cannot be selected.

**Felt intensity.** The optional layer is off by default and draws all currently
filtered events in one translucent `THREE.Points` call. Source precedence is
explicit: observed community CDI, then USGS ShakeMap modeled MMI, then Terra's
conservative magnitude-and-depth estimate. Source colour distinguishes those
cases while area represents approximate perceptible-shaking reach. The fallback
is an explanatory estimate, not an observation or ground-motion model.

**Tectonic boundaries.** The PB2002 plate-boundary GeoJSON is converted into a
single line-segment draw call. A second GPU point layer travels visually along
the same paths, making plate boundaries feel active without animating thousands
of DOM nodes.

**Event focus.** Selecting a quake animates the camera around the shortest arc
to its surface normal. As in story mode, the selection is soloed: the ripple
layer and the cluster rings go quiet and the chosen epicentre gets the only
breathing beacon on the globe, so the live dot is always the one being read.
A tangent-aligned ring repeatedly expands from the exact
epicentre while a detail card exposes depth, coordinates, local time, peak
intensity, felt-report count, source and any estimation caveat, plus the
original USGS report. A bounded USGS catalog query also ranks the selected event
against M2.5+ earthquakes within 500 km during the preceding year. The result is
shown as plain-language rank and a proportion bar rather than another isolated
number.

**Solution quality.** The feed carries USGS's own confidence signals and the
event's detail document carries more, so Terra shows them instead of presenting
every number as equally certain. The event card leads with review status —
reviewed by an analyst, or an automatic solution USGS may still revise — and a
collapsible "How well was this measured?" panel lists depth and epicentre
uncertainty, stations used, azimuthal gap, distance to the nearest station,
magnitude scale and its error, and the reporting network. All of it is read from
the origin product; nothing is inferred, and rows without published values are
omitted rather than filled in.

**Depth honesty.** When the recorded arrivals cannot resolve depth, USGS uses a
round standard estimate — usually 10 km — which is why so many epicentres look
like they happened at exactly the same depth. Terra does not guess this from the
number: the origin product's `depth-type` of `operator assigned` is the
authoritative signal. The interface translates that technical field into
"not measured" and "standard estimate" once the detail document confirms it. A
comparison between two such values says the depths are unknown rather than
equal, and the magnitude answer adds a caveat when the two events were measured
on different scales (mb versus Mww are not interchangeable). Measured depths
keep a decimal below 10 km, because rounding 4.3 km to "4 km" makes two different
events read as identical; every sentence is built from the same formatted string
it displays, so the prose can never round two numbers together and then call
them different.

**Live updates.** Terra checks the selected USGS feed automatically every two
minutes whenever the page is visible and story mode is not running. The refresh
button in Live telemetry lets the reader check immediately, reports loading and
failure states to assistive technology, and resets the next automatic check for
two minutes later. Place names wrap in the telemetry panel and retain their full
USGS wording in a native hover tooltip rather than ending in an ellipsis.

**Comparing two events.** The two events are identified by place rather than by
an index the reader has to memorise: the panel, the charts, and the written
answers all say "Ocós, Guatemala", and a matching pill floats over each marker on
the globe carrying a numbered chip, the shortened place name, and the magnitude.
Pills fade out at the limb, slide sideways rather than disappear behind the
panel, and the camera solves for a framing that keeps both markers in the clear
area beside it, easing the offset back when the pair is too far apart to hold.
The second event can also be chosen from a searchable in-page listbox, built
rather than delegated to a native select so the options carry the same
magnitude colouring as the globe.

**Country search and filters.** The event explorer contains a local index of 197
countries and sovereign states, including common aliases such as USA, UK,
Turkey, and Ivory Coast. Suggestions rank name prefixes ahead of aliases and
substring matches, support arrow-key selection, and require no geocoding API.
Selecting one starts a 3.2-second camera sequence: the camera pulls into a wider
lens, banks along the shortest great-circle route, then dives toward the
country as the lens compresses. Its actual boundary draws itself progressively
during the approach, then retains a moving scan highlight while a persistent,
closable seismic briefing reports the active range, filters and timeline,
inside-border count, strongest and latest events, and a separate count within
300 km offshore. Strongest and latest fall back to that offshore band when the
active view has no event on land. Beneath the summary, an accessible lollipop
timeline positions events from oldest to newest; height and size encode
magnitude while colour encodes focal depth. Every mark is keyboard-selectable
and opens the event card. The compact Natural Earth dataset covers 175
countries; missing borders use a clearly labeled
250 km navigation-centroid proxy. Date-line-safe geometry keeps crossing
countries and events stable.

Magnitude, focal-depth, and tsunami constraints filter the already-loaded feed
locally without another network request. Applying one rebuilds the two compact
marker buffers, resets the timeline to live, and updates the telemetry, picking
set, and Story Mode source together, so every part of the interface continues
to describe the same events. The active filter count stays on the toolbar after
the panel closes, and impossible combinations produce a resettable empty state
instead of an unexplained blank globe.

**Probable seismic sequences.** Surfaced in the UI as "quake clusters", because
the scientific term tells a first-time visitor nothing about what the rings
mean. `js/clusters.js` groups events using
magnitude-scaled spatial and temporal windows, 3D spatial buckets, and a
union-find pass. Groups appear only after a third member arrives. Their GPU
heatwave halos scale to geographic radius, inherit the mainshock's magnitude
colour, obey the timeline, and remain separately selectable without replacing
individual event markers.

These are exploratory statistical groupings, not authoritative aftershock
classifications. Determining whether an event is an aftershock depends on the
mainshock, fault geometry, catalogue completeness, and model assumptions.

**Sonification.** Sound is off by default and is never restored from a shared
link. The Sound switch in the Display panel creates or resumes a single Web
Audio context inside that gesture, satisfying browser autoplay policy, and the
switch reflects whatever the context actually granted rather than what was
asked for. Magnitude controls impact gain and decay, depth lowers
pitch and filter brightness, longitude controls stereo position, and latitude
changes timbre. Timeline playback, manual scrub previews, event selection,
Story chapters, and selected sequences use the same synthesis engine with
polyphony and cue-rate limits.

**Shareable views.** URL parameters preserve feed, magnitude and depth filters,
the tsunami constraint, colour mode, plates, sunlight, sequence visibility,
felt-intensity visibility (`felt=1`), timeline position, country, selected
event, and both sides of an earthquake comparison. Inputs are validated before
use. Transient changes replace browser history while explicit feed, country,
and event choices create navigable history entries; back and forward restore
the view without replaying the launch sequence. Sound is intentionally excluded.

The Share panel shows the canonical link in a selectable field, lists in plain
language what the link reopens, and offers the system share sheet where
`navigator.share` exists. Copying prefers the async clipboard API; when the
document lacks focus or the context is insecure it falls back to selecting the
field and reports that the user should press Ctrl+C rather than silently
claiming success.

**Day and night.** `js/sun.js` computes the subsolar point — the spot where the
sun is directly overhead — using the low-precision solar position algorithm from
the Astronomical Almanac. It is accurate to about 0.01°, which is far tighter
than a terminator drawn in screen pixels needs, and it checks out against the
solstices (±23.44° declination) and equinoxes (0°).

That direction feeds one shared vector aliased by the land, shell, and
atmosphere shaders, so the terminator costs nothing per frame. Land dots fade to
a dark blue on the night side through a soft twilight band, the atmosphere
brightens on the lit limb because that is the direction air actually scatters
toward, and city lights come from the DMSP night-lights mosaic sampled once per
dot at build time and stored as a single attribute — no extra texture unit and
no extra draw call.

Crucially the sun follows the *timeline cursor*, not the wall clock. Scrub back
twelve hours and the terminator swings to the other side of the planet; play a
30-day window and the day/night line whips around thirty times. So you can see
whether an event struck its region in daylight or in the middle of the night,
which is also what the detail card and the story narration report.

**Story mode.** `js/story.js` turns the current feed into a six-chapter tour.
Chapters are the strongest events, filtered so that two epicentres within 600 km
of each other never both appear — otherwise an aftershock sequence retells the
same story six times. Each chapter flies to the epicentre, then holds with a slow
push-in. A chapter now lasts 15 seconds: 2.6 seconds of travel and 12.4 seconds
to read. Between chapters the camera first lifts into orbit, follows the shortest
great-circle route traced as a temporary seismic signal, then descends into the
next framing. Reduced-motion users get a short direct refocus instead.

The subject is the only thing pulsing: the ripple layer and the cluster rings go
quiet for the duration, and the narrated epicentre gets its own breathing core
and ripple, so there is no ambiguity about which dot the text is describing.
Where that dot sits on screen is negotiated rather than fixed. Story mode reads
the HUD's real bounding boxes and offers the globe a ranked list of clear spots,
alternating left and right so consecutive shots do not repeat; the globe runs a
Newton solve over the projection to find the eye position that lands the subject
on the first one it can reach, and re-solves every frame so the push-in cannot
drift the epicentre out from under the lens. Not every framing is reachable —
lifting a subject near the south pole above centre would need the eye to cross
the pole, where the horizon flips — so unreachable targets are skipped and dead
centre backstops the list. Grabbing the globe releases the hold.

The narration deliberately stays short. It explains where and when the
earthquake happened, what its depth means for surface shaking, and whether USGS
marked it for tsunami review. Technical plate names, energy ratios, catalog
ranks, and population models do not compete with the main story. Auto-refresh
pauses during a tour so the marker buffers are not rebuilt mid-chapter.

Each chapter also resolves the best available shaking intensity (community CDI,
ShakeMap MMI, or a clearly labeled Terra estimate), country or nearest-country
context, tsunami status, and the same preceding-year regional comparison used by
the event card. When USGS publishes a PAGER product, Terra also reads its
LandScan-backed population exposure at MMI III+ and MMI V+; smaller events
without PAGER say that no official estimate is available instead of substituting
a magnitude-based guess. These details live in a separate, collapsed “Impact &
context” guide rather than inside the story card. It uses an intensity spectrum,
a regional comparison bar, and short explanations such as “stronger than about
89 out of 100.” Population exposure is written plainly and identified as an
estimate, not a report of injuries or damage.

**Launch sequence.** The loader is not an overlay in front of the globe, it *is*
the globe. `js/intro.js` starts on the first frame and takes over the real
camera, so there is no cut between loading and the finished view.

The shot falls in from deep space through a raymarched nebula skydome and a
field of warp streaks that stretch radially to sell velocity, then the land
layer collapses out of a drifting dust cloud into the planet. That collapse is
the same 13,000-point cloud used for the continents: every dot carries a
scattered origin and a per-dot delay, and one uniform interpolates it home, so
the effect costs no extra geometry. Focal length widens to 78° during the
approach and returns to 38° as the camera settles, and a slight camera roll
levels out on arrival. The whole flight runs 4.3 seconds, short enough to sit
through on a repeat visit.

If the feed is slow the sequence holds at the end of the approach and keeps
orbiting rather than freezing, resuming the moment data lands. The nebula drops
from five fbm octaves to three afterwards and stays on as an ambient backdrop.
Clicking or pressing a key skips to the end, and reduced-motion users get the
finished globe immediately.

**Picking.** Raycasting against a point cloud ignores depth, so a hit on the far
side of the planet would otherwise register through the globe. Hits are filtered
by comparing the event's surface normal against the camera direction.

## Design notes

- Magnitude is logarithmic, so the colour ramp and the size curve are both
  front-loaded. Most events are under magnitude 3 and should stay visually quiet
  or the map turns into noise.
- The camera distance is derived from the tighter of the two field-of-view axes,
  so the globe fits correctly in tall, wide, and square viewports.
- An opaque sphere slightly inside the dot radius occludes the far hemisphere,
  which is what makes the dot cloud read as a solid planet.
- UI entrance timing, camera travel, timeline playback, colour morphs, plate
  pulses, and impact rings use separate motion scales so the interface remains
  readable while the data layer feels alive.

## Data attribution

- Earthquake data: [USGS Earthquake Hazards Program](https://earthquake.usgs.gov/)
- Plate boundaries: PB2002 dataset by Peter Bird, converted and distributed by
  [fraxen/tectonicplates](https://github.com/fraxen/tectonicplates) under
  ODC Attribution 1.0.
- City lights: DMSP night-lights mosaic from
  [NASA Visible Earth](https://visibleearth.nasa.gov/images/55167/earths-city-lights),
  downsampled to a 1024×512 grayscale mask. Public domain.
- Country navigation centres: ISO country coordinates adapted from
  [komsitr/country-centroid](https://github.com/komsitr/country-centroid).
- Country boundaries: [Natural Earth 1:110m Admin 0 countries](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/),
  public domain.

## Known gaps

- Physical mobile GPU coverage still varies; the responsive layout has been
  browser-tested, but older devices may reduce WebGL animation smoothness.
