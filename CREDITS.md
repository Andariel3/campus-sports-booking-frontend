# Credite fotografii

Fotografiile facilităților (`src/assets/photos/`) sunt fotografii reale de pe
[Wikimedia Commons](https://commons.wikimedia.org/), folosite sub licența indicată.
Toate au fost **decupate la 3:2, redimensionate (640 px și 1280 px) și convertite în WebP**.
Variantele modificate sunt distribuite sub aceeași licență (CC BY-SA).

Sunt fotografii *ilustrative* (nu ale bazei sportive USV) și se înlocuiesc cu fotografii
proprii ale facilităților când acestea există.

| Fișier | Autor | Sursă | Licență |
|---|---|---|---|
| `bazin-inot-*.webp` | Mgeoffroy | [Indoor Swimming.jpg](https://commons.wikimedia.org/wiki/File:Indoor_Swimming.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| `teren-tenis-*.webp` | MargaritaAnisimova | [Hard courts.jpg](https://commons.wikimedia.org/wiki/File:Hard_courts.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| `teren-fotbal-*.webp` | TheRegentsInternationalSchoolBangkok | [Artificial Turf Football Field at Regent's International School Bangkok.jpg](https://commons.wikimedia.org/wiki/File:Artificial_Turf_Football_Field_at_Regent%27s_International_School_Bangkok.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| `teren-baschet-*.webp` | SaHUoeu WHSK SHA | [Commons, fișier 82221692](https://commons.wikimedia.org/?curid=82221692) (sală de baschet, Hong Kong) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |

Atribuirea apare și în subsolul aplicației (`AppFooter`).

## Regenerare

```bash
# crop 3:2, apoi câte o variantă de 640 și 1280 px
ffmpeg -i original.jpg -vf "crop=W:H:X:Y,scale=1280:-2:flags=lanczos" -map_metadata -1 -c:v libwebp -quality 74 -compression_level 6 nume-1280.webp
ffmpeg -i original.jpg -vf "crop=W:H:X:Y,scale=640:-2:flags=lanczos"  -map_metadata -1 -c:v libwebp -quality 74 -compression_level 6 nume-640.webp
```
