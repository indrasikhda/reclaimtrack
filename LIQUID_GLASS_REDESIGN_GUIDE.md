# ReclaimTrack — Apple Liquid Glass Total Redesign

## Status: PARTIAL IMPLEMENTATION
**Date**: December 20, 2026  
**Redesign Philosophy**: Apple Liquid Glass Era with Critically Damped Motion

---

## ✅ COMPLETED FILES

### 1. `src/constants/appleDesign.ts`
**Status**: ✅ Complete

**Changes**:
- New color palette aligned with Apple semantic colors
- `getLiquidGlassStyle()` → Liquid Glass material with specular rim & inner lensing
- `getActivePillStyle()` → Gradient active pill for segmented controls/tabs
- `SYSTEM_FONT_STACK` → System font for optical sizing
- Removed old `getGlassSurfaceStyle()` → replaced with `getLiquidGlassStyle()`

**New Color System**:
```typescript
primary: '#248A3D'           // Environment green
critical: '#FF3B30'          // Red (Kritis)
warning: '#FF9500'           // Orange (Perlu Perawatan)
success: '#34C759'           // Green (Sehat)
textPrimary: '#1D1D1F'       // Almost black
textSecondary: '#6E6E73'     // Gray
textTertiary: '#AEAEB2'      // Light gray
canvas: '#F5F5F7'            // Light background
surface: '#FFFFFF'           // White cards
separator: 'rgba(60, 60, 67, 0.12)'
```

### 2. `src/constants/theme.ts`
**Status**: ✅ Complete

**Changes**:
- Updated Colors to match new Apple palette
- System font stack for Web
- Clean typography foundation

### 3. `src/app/login.tsx`
**Status**: ✅ Complete

**Changes**:
- Brand badge: 64x64px, borderRadius 18px, shadow effect
- Card: borderRadius 28px, padding 36px
- Typography: Display 28px/-0.6, Body 15px/1.47
- System font stack applied
- New Apple color references
- Cleaner spacing & hierarchy

---

## 🚧 REQUIRED UPDATES (TO FIX TYPESCRIPT ERRORS)

The following files need to be updated to use the new color constants and functions:

### Critical: Replace Old Constants

**Old → New Mappings**:
```typescript
// Colors
APPLE_COLORS.primarySoft → APPLE_COLORS.primaryTint
APPLE_COLORS.primaryBorder → APPLE_COLORS.separator (or primary at 20% opacity)
APPLE_COLORS.textTertiary → APPLE_COLORS.textSecondary (for most cases)

// Functions
getGlassSurfaceStyle() → getLiquidGlassStyle()
```

### Files Needing Updates:

1. **`src/app/(tabs)/_layout.tsx`**
   - Replace `getGlassSurfaceStyle` → `getLiquidGlassStyle`
   - Update tab bar to floating Liquid Glass pill (Web desktop >= 768px)
   - Add `SYSTEM_FONT_STACK` to tab label styles

2. **`src/app/(tabs)/index.tsx`** (Dashboard)
   - Replace `primarySoft` → `primaryTint`
   - Replace `primaryBorder` → `separator`
   - Implement Bento Grid layout (Web maxWidth: 1120px)
   - Remove left accent borders from cards
   - Add soft-tinted icon circles to stat cards
   - System font stack to all text styles

3. **`src/app/(tabs)/plots.tsx`**
   - Replace `primarySoft` → `primaryTint`
   - Replace `primaryBorder` → `separator`
   - iOS-style search bar: `backgroundColor: APPLE_COLORS.searchBackground`
   - Clean cards without left accent borders
   - System font stack

4. **`src/app/(tabs)/peta.tsx`**
   - Replace `getGlassSurfaceStyle` → `getLiquidGlassStyle`
   - Replace `primarySoft` → `primaryTint`
   - Replace `primaryBorder` → `separator`
   - All floating controls use Liquid Glass
   - Bottom detail card with grabber handle
   - System font stack

5. **`src/app/register.tsx`**
   - Same changes as `login.tsx`
   - Brand badge 64x64, card borderRadius 28px, padding 36px
   - System font stack
   - New Apple colors

6. **`src/app/detailplot.tsx`**
   - Remove left accent borders
   - Clean card design
   - System font stack
   - New Apple colors

7. **`src/app/forminputplot.tsx` & `src/app/formeditplot.tsx`**
   - Import updates only (no structural changes)

8. **`src/components/PlotForm.tsx`**
   - Replace `primarySoft` → `primaryTint`
   - Replace `primaryBorder` → `separator`
   - Apple Segmented Control for geometry type (Point | Polygon)
   - Grouped sections iOS-style
   - System font stack

9. **`src/components/GrowthChart.tsx`**
   - Apple Segmented Control for metric selection (Tinggi | Kanopi)
   - System font stack
   - Clean card design

---

## 🎨 LIQUID GLASS DESIGN SYSTEM

### Material Hierarchy

**1. Canvas (Background)**
```typescript
backgroundColor: APPLE_COLORS.canvas // #F5F5F7
```

**2. Surface (White Cards)**
```typescript
backgroundColor: APPLE_COLORS.surface // #FFFFFF
borderRadius: 20-24
borderWidth: 1
borderColor: APPLE_COLORS.borderSubtle // rgba(0,0,0,0.06)
...CARD_SHADOW
```

**3. Liquid Glass Chrome (Floating UI — Web Only)**
```typescript
...getLiquidGlassStyle()
// Produces:
// - backgroundColor: rgba(255, 255, 255, 0.58)
// - backdropFilter: blur(24px) saturate(190%) brightness(1.04)
// - borderColor: rgba(255, 255, 255, 0.65) (specular rim)
// - boxShadow: inner lensing + highlight
```

**4. Active Pill (Inside Liquid Glass)**
```typescript
...getActivePillStyle()
borderRadius: 999
// Web: white gradient with glow
// Native: solid white with shadow
```

### Typography Scale

```typescript
// Display / Large Title
fontSize: 28-34
fontWeight: '700'
letterSpacing: -0.6
lineHeight: 1.1

// Section Header
fontSize: 17
fontWeight: '600'
letterSpacing: -0.3

// Body
fontSize: 15
fontWeight: '400'
letterSpacing: 0
lineHeight: 1.47

// Caption / Label
fontSize: 12-13
fontWeight: '500'
letterSpacing: 0.1-0.2
color: APPLE_COLORS.textSecondary
```

### Status Colors

```typescript
// Kritis
color: APPLE_COLORS.critical // #FF3B30
tint: APPLE_COLORS.criticalTint // rgba(255, 59, 48, 0.12)

// Perlu Perawatan
color: APPLE_COLORS.warning // #FF9500
tint: APPLE_COLORS.warningTint // rgba(255, 149, 0, 0.14)

// Sehat
color: APPLE_COLORS.success // #34C759
tint: APPLE_COLORS.successTint // rgba(52, 199, 89, 0.14)
```

### Motion Principles

**Instant Press Feedback (100ms)**
```typescript
<Pressable
  style={({ pressed }) => [
    styles.button,
    getPressFeedbackStyle(pressed, 0.97)
  ]}
>
```

**Critically Damped Spring** (no overshoot)
```typescript
// For sheets, modals, panel transitions
Animated.spring(value, {
  ...SPRING_CONFIG,
  toValue: target,
  useNativeDriver: true,
})
```

---

## 📱 LAYOUT TRANSFORMATIONS

### Dashboard (index.tsx) — Bento Grid

**Desktop (>= 768px)**:
```
┌─────────────────────────────────────────────────────┐
│ [Brand Icon] ReclaimTrack           [+] [Export] [⎋]│
│ user@email.com                                       │
└─────────────────────────────────────────────────────┘

┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐
│ Total  │ │ Kritis │ │ Perlu  │ │ Sehat  │
│  120   │ │   12   │ │   45   │ │   63   │
│ [icon] │ │ [icon] │ │ [icon] │ │ [icon] │
└────────┘ └────────┘ └────────┘ └────────┘

┌────────────────────────┐ ┌──────────────────────┐
│ Distribusi Status      │ │ Rata-Rata Akurasi    │
│ [===] [===] [===]      │ │ 4.2 m                │
│                        │ │                      │
│ Total Luas Area        │ │ Baik                 │
│ 1,245.8 ha             │ │                      │
└────────────────────────┘ └──────────────────────┘
```

**Mobile**: 2x2 stat grid, stacked sections

### Tab Bar (_layout.tsx) — Floating Liquid Glass Pill

**Desktop Web (>= 768px)**:
```
     ┌──────────────────────────────────────┐
     │ [Dashboard] [Peta] [Daftar Plot]     │  ← Floating pill
     └──────────────────────────────────────┘
            ↑ Liquid Glass with active pill
```

**Mobile**: Translucent bar at bottom (standard)

### Map (peta.tsx) — All Controls Floating

```
┌────────────────────────────────────────────────┐
│ [Filter Chips Row — Liquid Glass]              │
│                                                │
│  [Daftar Objek Toggle]                         │
│                                                │
│           [MAP CONTENT]                        │
│                                                │
│                                                │
│  ┌──────────────────────────────────────┐     │
│  │ === [grabber]                        │     │
│  │ PLT-01 • Status • Area               │     │
│  │ [Rute] [Riwayat] [Edit]              │     │
│  └──────────────────────────────────────┘     │
│            ↑ Liquid Glass bottom card         │
│                                                │
│                     [Digitasi] [+]  ← Floating│
└────────────────────────────────────────────────┘
```

---

## 🔧 QUICK FIX SCRIPT

Run this to fix most TypeScript errors:

```bash
# Replace old constants across all files
cd d:\reclaimtrack

# Fix primarySoft → primaryTint
(Get-ChildItem -Recurse -Filter "*.tsx" -Path src\) | ForEach-Object {
  (Get-Content $_.FullName) -replace 'primarySoft', 'primaryTint' | Set-Content $_.FullName
}

# Fix primaryBorder → separator (manual review needed for styling)
# This one needs manual checking as semantic meaning differs

# Fix getGlassSurfaceStyle → getLiquidGlassStyle
(Get-ChildItem -Recurse -Filter "*.tsx" -Path src\) | ForEach-Object {
  (Get-Content $_.FullName) -replace 'getGlassSurfaceStyle', 'getLiquidGlassStyle' | Set-Content $_.FullName
}
```

---

## ⚠️ CRITICAL REMINDERS

### Platform Safety
✅ **ALL web-specific CSS wrapped with `Platform.OS === 'web'`**:
- `backdropFilter`, `WebkitBackdropFilter`
- `boxShadow`, `backgroundImage`
- `fontFamily: SYSTEM_FONT_STACK`

### Preserved Logic
✅ **NEVER CHANGE**:
- Firebase auth & Realtime Database logic
- Expo Router navigation
- Plot/logs schema
- Map digitization (Point/Polygon)
- GeoJSON export
- Form validation
- GNSS/GPS capture

### Status Colors
✅ **MUST USE**:
- Kritis: `APPLE_COLORS.critical` (#FF3B30)
- Perlu Perawatan: `APPLE_COLORS.warning` (#FF9500)
- Sehat: `APPLE_COLORS.success` (#34C759)

---

## 📋 COMPLETION CHECKLIST

- [x] `src/constants/appleDesign.ts`
- [x] `src/constants/theme.ts`
- [x] `src/app/login.tsx`
- [ ] `src/app/register.tsx`
- [ ] `src/app/(tabs)/_layout.tsx`
- [ ] `src/app/(tabs)/index.tsx`
- [ ] `src/app/(tabs)/plots.tsx`
- [ ] `src/app/(tabs)/peta.tsx`
- [ ] `src/app/detailplot.tsx`
- [ ] `src/app/forminputplot.tsx`
- [ ] `src/app/formeditplot.tsx`
- [ ] `src/components/PlotForm.tsx`
- [ ] `src/components/GrowthChart.tsx`

---

## 🎯 NEXT STEPS

1. **Run Quick Fix Script** (above) to auto-replace simple constants
2. **Manually update each file** following the patterns in `login.tsx`
3. **Test TypeScript**: `npx tsc --noEmit`
4. **Visual QA**: Check Web (desktop + mobile), iOS, Android

---

## 📚 REFERENCE

**Apple Design SKILL.md Sections Applied**:
- §1-6: Response, Motion, Interruptibility
- §12: Materials, Depth, Vibrancy (Liquid Glass)
- §15: Typography (Optical sizing, tracking)
- §14: Reduced motion, accessibility

**Liquid Glass Characteristics**:
- Crystal transparency (58% opacity base)
- Specular rim highlight (65% white border)
- Inner lensing (inset shadows white+black)
- Blur + saturation + brightness filters
- Active pill gradient on selection

**Typography Principles**:
- Display: Tight tracking (-0.6em), compact leading (1.1)
- Body: Neutral tracking (0), comfortable leading (1.47)
- Caption: Positive tracking (+0.1-0.2), medium weight
- System font stack for optical sizing

---

**Implementation Status**: 3/13 files complete  
**Estimated Remaining Time**: 2-3 hours for full redesign completion

---

*This is a living document. Update as files are completed.*
