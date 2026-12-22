# Ambience lore log
No source found describes territory sounds, so every sound is inferred from sourced features or marked invented.
SOURCED features
- ThunderClan: oak forest, thick undergrowth; owls nest in the Owl-Tree; planted Tallpines; Twolegplace borders it. https://warriorcats.com/?p=55839
- RiverClan: island camp ringed by reeds, willows, clear flowing river, water lapping at reeds, fish. https://warriorcats.com/content/article/the-forest-map-riverclan
- ShadowClan: marshy pine forest, Thunderpath border with monsters. https://warriorcats.com/content/article/the-forest-map-shadowclan ; eats frogs/toads (WebSearch summary, page not pinned down)
- WindClan: windswept heather and gorse moor; farm with sheep at its edge. https://warriorcats.com/content/article/the-forest-map-windclan
- SkyClan: steep reddish gorge, river emerges under the Rockpile, Twolegplace across scrubland. WebSearch summary of fan wikis (pages not fetched)
NOT SOURCED (real-world British wildlife, chosen to fit)
- woodpecker, woodpigeon, songbird, moorhen, duck, skylark, crickets, midges, marsh drips, gorge wind tone, owls outside ThunderClan
- ThunderClan stream: one fan source mentions a small stream; the official page mentions only the river

# Levels
Measured only; nobody has listened to this. Numbers are from `node audio-levels.mjs alerts <clan>` (see `playtest/README.md`), default sliders, dB relative to full scale, thunder, wind and river.

The rule: the ambience layer has a ceiling, a limiter set 6 dB under the level of the quietest alert sting (`AMBIENCE_CEILING_DB` in `src/render/audioMix.ts`). It is worked out from the stings, so a quieter sting added later lowers it. Camp-life sounds are not under the ceiling.

| Loudest 0.4 s of the background | Zoomed out | Default | Zoomed in |
|---|---|---|---|
| Storm, before the ceiling | -34.4 | -34.0 | -33.6 |
| Storm, now | -38.3 | -38.5 | -38.7 |
| Day (thunder), now | -44.5 | -41.2 | -39.1 |
| Night (thunder), now | -43.8 | -40.5 | -39.0 |

Whole-storm average is about -45 zoomed out, -42.7 default, -40.9 zoomed in, so a storm still comes closer as you zoom; only its claps stop getting louder.

| Alert against a storm's loudest moment, zoomed in (worst case) | Sting | Room with no ducking: before | now | Room as heard (ducked): before | now |
|---|---|---|---|---|---|
| storm cleared | -30.6 | 3.0 | 8.1 | 9.0 | 14.1 |
| warning pulse | -31.0 | 2.6 | 7.7 | 10.1 | 15.2 |
| birth | -28.5 | 5.1 | 10.2 | 11.1 | 16.2 |
| raid | -28.3 | 5.3 | 10.4 | 14.3 | 19.4 |
| storm warning | -27.9 | 5.7 | 10.8 | 13.2 | 18.3 |
| falling | -27.4 | 6.2 | 11.3 | 15.2 | 20.3 |
| chime | -27.2 | 6.4 | 11.5 | 12.4 | 17.5 |
| ceremony, death | -25.6 | 8.0 | 13.1 | 14.0, 17.0 | 19.1, 22.1 |

With every slider at full (Ambience no longer set below Alerts) the storm-cleared chime has 5.6 dB with no ducking (was 0.8) and 11.6 dB as heard (was 6.6). On a calm day or night every alert has at least 8 dB with no ducking and 13.8 dB as heard. The ceiling trims the loudest calm-weather calls only when zoomed right in: 0.6 dB by day, 1.2 dB at night.
