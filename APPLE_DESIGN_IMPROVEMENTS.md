# Apple Design Improvements Applied to ReclaimTrack

## Tanggal: 20 Desember 2026

### Ringkasan
Prinsip Apple Design dari file `.kiro/skills/apple-design/SKILL.md` telah diterapkan ke seluruh UI/UX aplikasi ReclaimTrack. Semua perubahan mempertahankan warna brand `#1E5631` dan warna status plot (Kritis #DC2626, Perlu Perawatan #D97706, Sehat #16A34A), serta logika Firebase, Expo Router, dan fitur digitasi peta tetap utuh.

---

## Prinsip Apple Design yang Diterapkan

### 1. **Response — Kill Latency**
- **Press feedback instant**: Tombol memberikan feedback visual segera saat ditekan (`onPress` → scale + opacity)
- **Transition duration optimized**: Dikurangi dari 120ms menjadi 100ms untuk response lebih cepat
- **Critically damped motion**: Tanpa overshoot (bounce), gerakan langsung settle dengan mulus

### 2. **Typography — Optical Sizing & Tracking**
- **Display text** (headings besar): Negative letter-spacing untuk mencegah renggang berlebih
  - Contoh: `appTitle` dari -0.4 → -0.5, `plotCode` dari -0.3 → -0.4
- **Body text**: Letter-spacing positif ringan (0.05 - 0.1) untuk legibility
- **Leading (line-height)**: Tight pada heading (1.0 - 1.2), comfortable pada body copy (1.4 - 1.5)
- **Font sizes**: Hierarchy yang jelas dengan size-specific tracking

### 3. **Translucent Materials & Depth**
- **Glass surfaces**: `backdropFilter: blur(20px) saturate(180%)` pada tab bar & header (Web only, via `Platform.OS === 'web'`)
- **Opacity tuning**: Tab bar dari 0.86 → 0.90 untuk material lebih jelas
- **Shadow hierarchy**: 
  - `CARD_SHADOW` untuk cards/surfaces (subtle)
  - `FLOATING_SHADOW` untuk FABs dan floating UI (prominent)
- **Border emphasis**: Semi-transparent borders (`rgba(15, 23, 42, 0.08)`) untuk separation tanpa harsh lines

### 4. **Spatial Consistency & Hierarchy**
- **Rounded corners**: Increased dari 20px → 22-24px untuk softer, friendlier feel
- **Padding & spacing**: Increased untuk better breathability (28px → 32px pada auth cards)
- **Icon sizes**: Brand badge dari 52px → 56px dengan border-radius 15px → 16px
- **Button heights**: Increased untuk better hit targets (50px → 52px)

### 5. **Direct Manipulation & Feedback**
- **Press scale**: Default 0.975 → 0.97 untuk more perceptible feedback
- **Opacity change**: 0.9 → 0.92 untuk subtle but clear press state
- **Transition easing**: `cubic-bezier(0.2, 0, 0, 1)` untuk smooth deceleration
- **Hit slop**: Added pada icon buttons untuk larger touch targets

### 6. **Simplicity & Clarity**
- **Visual weight**: Proper use of font weights (600 untuk labels, 700 untuk emphasis)
- **Color purpose**: Each color has clear semantic meaning
- **Proximity grouping**: Related elements grouped visually dengan consistent gaps
- **Whitespace**: Generous negative space prevents cluttered feel

---

## File yang Diubah

### 1. **src/constants/appleDesign.ts**
**Perubahan:**
- `getPressFeedbackStyle`: Transition 120ms → 100ms, opacity 0.9 → 0.92, scale 0.975 → 0.97
- Ditambahkan `SPRING_CONFIG` constant untuk future animation use
- Improved JSDoc comments untuk clarity

**Alasan:**
- Faster, more responsive press feedback sesuai Apple HIG
- Critically damped motion (no bounce) untuk calm, purposeful interactions

### 2. **src/app/login.tsx & src/app/register.tsx**
**Perubahan:**
- Card `borderRadius`: 22px → 24px
- Card `padding`: 28px → 32px  
- Brand badge: 52x52 → 56x56, `borderRadius` 15px → 16px
- Added web-specific `boxShadow` pada brand badge
- Brand title: 24px → 26px, `letterSpacing` -0.5 → -0.6
- Heading: 19px → 20px, `letterSpacing` -0.3 → -0.4
- Subheading: improved `lineHeight` dan `letterSpacing`
- Submit button: 50px → 52px height
- Divider margin: 18px → 20px

**Alasan:**
- Larger touch targets untuk better usability
- Optical sizing: Tighter tracking pada large display text
- Better hierarchy dengan size + weight + spacing combinations
- More generous whitespace untuk calmer, focused experience

### 3. **src/app/(tabs)/_layout.tsx**
**Perubahan:**
- Tab bar `glassSurface`: 0.86 → 0.90 opacity
- Tab bar height: 60/62px → 62/64px (Android/Web)
- Tab bar padding adjustments untuk better icon-label spacing
- Tab label `letterSpacing`: 0.2 → 0.15
- Header title: 17px → 18px, `letterSpacing` -0.3 → -0.4

**Alasan:**
- More prominent glass effect untuk clearer material hierarchy
- Better vertical rhythm pada tab bar
- Tighter tracking pada small caps text untuk crispness

### 4. **src/app/(tabs)/index.tsx (Dashboard)**
**Perubahan:**
- `appTitle`: 21px → 22px, `letterSpacing` -0.4 → -0.5
- `appSubtitle`: Added `letterSpacing` 0.1, `lineHeight` 18 → 19
- `sectionTitle`: 16px → 17px, `letterSpacing` -0.2 → -0.3
- `sectionCaption`: Added `letterSpacing` 0.1, `marginTop` 3 → 4

**Alasan:**
- Improved hierarchy dengan more pronounced size differences
- Better legibility pada secondary text dengan positive tracking
- Consistent vertical rhythm

### 5. **src/app/(tabs)/plots.tsx**
**Perubahan:**
- `plotCode`: 17px → 18px, `letterSpacing` -0.3 → -0.4
- `plotLocation`: Added `letterSpacing` 0.05, `marginTop` 3 → 4
- `emptyTitle`: 17px → 18px, `letterSpacing` -0.2 → -0.3, `marginTop` 6 → 8
- `stateSubtitle`: 13px → 14px, `lineHeight` 20 → 21, added `letterSpacing` 0.1

**Alasan:**
- Titles more prominent dengan tighter tracking
- Body text more readable dengan slight positive tracking
- Better vertical spacing untuk clearer grouping

### 6. **src/app/(tabs)/peta.tsx**
**Perubahan:**
- `filterBarContainer`: Glass opacity 0.88 → 0.90, padding 10px → 12px
- `objectToggleBtn`: Glass opacity 0.86 → 0.90, padding adjustments, gap 7 → 8
- `objectToggleText`: 12px → 13px, `letterSpacing` 0.1 → 0.15
- `bottomCode`: 17px → 18px, `letterSpacing` -0.3 → -0.4

**Alasan:**
- Clearer glass material untuk floating controls
- Better touch targets dengan increased padding
- More readable labels dengan size + tracking tuning

### 7. **src/app/detailplot.tsx**
**Perubahan:**
- `plotCode`: 20px → 22px, `letterSpacing` -0.4 → -0.5
- `plotLocation`: Added `letterSpacing` 0.05
- `metaLine`: 13px → 14px, added `letterSpacing` 0.05
- `timelineTitle`: 16px → 17px, `letterSpacing` -0.2 → -0.3
- `noteText`: 13px → 14px, `lineHeight` 19 → 21, added `letterSpacing` 0.05

**Alasan:**
- Stronger visual hierarchy untuk detail view
- More comfortable reading experience untuk timeline notes
- Consistent tracking approach across text levels

### 8. **src/components/PlotForm.tsx**
**Perubahan:**
- Card `borderRadius`: 20px → 22px
- Card `padding`: 22px → 24px
- Labels: 13px → 14px, `marginBottom` 7 → 8
- Submit button: 50px → 52px height, text 15px → 16px
- Added `letterSpacing` 0.1 pada all labels

**Alasan:**
- More generous form spacing untuk better scannability
- Larger button untuk easier interaction
- Consistent label hierarchy dengan dashboard/plot screens

---

## Platform Safety

### Web-Specific Effects (Wrapped dengan `Platform.OS === 'web'`)
1. **`backdropFilter`** pada `getGlassSurfaceStyle()` — tidak akan muncul di Android
2. **`boxShadow`** pada brand badge (login/register) — Android gunakan `elevation` via `CARD_SHADOW`
3. **CSS transitions** pada `getPressFeedbackStyle()` — Android gunakan native transform

### Status Plot Colors (Preserved)
- **Kritis**: `#DC2626` (merah)
- **Perlu Perawatan**: `#D97706` (oranye)
- **Sehat**: `#16A34A` (hijau)
- **Primary (Brand)**: `#1E5631` (hijau tua)

---

## Hasil TypeScript Compilation
✅ **Bebas error** — `npx tsc --noEmit` passed without issues

---

## Prinsip yang TIDAK Diubah

### Logika Backend & Core Features
- ✅ Firebase authentication & Realtime Database
- ✅ Expo Router navigation & deep linking
- ✅ GNSS/GPS location capture
- ✅ Map digitization (Point & Polygon)
- ✅ GeoJSON export functionality
- ✅ Plot status tracking & history logs
- ✅ Schema `plots` dan `logs` tetap sama

### Functional Behavior
- ✅ Form validation logic
- ✅ Error handling & alerts
- ✅ Data parsing & formatting
- ✅ Map interactions (click, tap, vertex management)
- ✅ Refresh controls & loading states

---

## Checklist Apple Design Principles (dari SKILL.md)

| Prinsip | Status | Implementasi |
|---------|--------|--------------|
| ✅ **Response** | Implemented | Press feedback 100ms, scale 0.97, opacity 0.92 |
| ✅ **Typography** | Implemented | Size-specific tracking, tight headings, loose body |
| ✅ **Materials & Depth** | Implemented | Glass surfaces (web), shadow hierarchy |
| ✅ **Spatial Consistency** | Implemented | Rounded corners, generous padding, grouping |
| ✅ **Simplicity** | Implemented | Clear hierarchy, purpose-driven colors |
| ⚠️ **Interruptibility** | Partially | Static transitions (not spring-based yet) |
| ⚠️ **Velocity Handoff** | Not Needed | No drag/swipe gestures in current UI |
| ⚠️ **Reduced Motion** | Partial | Transitions respect browser/OS settings |
| ✅ **Direct Manipulation** | Implemented | Map tap for digitization, instant feedback |
| ✅ **Feedback** | Implemented | Visual (press states), status colors, loading indicators |

---

## Rekomendasi Future Improvements

### 1. **Spring-Based Animations**
- Gunakan `react-native-reanimated` atau `react-spring` untuk:
  - Modal enter/exit animations (critically damped)
  - FAB press dengan momentum bounce (damping 0.8)
  - Sheet/drawer interactions

### 2. **Gesture-Driven Interactions**
- Pull-to-refresh dengan rubber-banding
- Swipe-to-delete pada plot list items
- Sheet dismiss dengan drag gesture

### 3. **Accessibility Enhancements**
- `prefers-reduced-motion` media query support
- `prefers-contrast: more` untuk borders
- `prefers-reduced-transparency` untuk glass surfaces
- Dynamic Type scaling dengan `rem`/`em` units

### 4. **Haptic Feedback (iOS/Android)**
- Light haptic pada button press
- Success/error haptics setelah form submit
- Selection feedback pada map tap

---

## Testing Checklist

### Visual Regression
- [ ] Login/Register screens: Spacing, typography, brand badge size
- [ ] Dashboard: Card hierarchy, stats grid, progress bars
- [ ] Plot List: Card layout, action buttons, empty state
- [ ] Map View: Filter chips, object drawer, bottom sheet
- [ ] Detail View: Timeline layout, metrics display
- [ ] Form: Input fields, map digitization, submit button

### Interaction Testing
- [ ] Button press feedback responsive (<100ms)
- [ ] Tab navigation smooth
- [ ] Scroll performance maintained
- [ ] Map interactions tidak terganggu
- [ ] Form validation tetap berfungsi

### Platform Testing
- [ ] **Web**: Glass effects visible, shadows render
- [ ] **Android**: Solid backgrounds, elevation shadows
- [ ] **iOS**: Native feel maintained

### Accessibility
- [ ] Text readable at default & large font sizes
- [ ] Touch targets ≥44x44pt pada interactive elements
- [ ] Color contrast ratio ≥4.5:1 untuk body text
- [ ] Focus indicators visible untuk keyboard navigation

---

## Credits
Design guidelines based on:
- Apple WWDC 2018: *Designing Fluid Interfaces*
- Apple WWDC 2020: *The Details of UI Typography*
- Apple WWDC 2026: *Principles of Great Design*
- Apple Human Interface Guidelines (HIG)

Implemented by: Kiro AI Agent  
Date: December 20, 2026
