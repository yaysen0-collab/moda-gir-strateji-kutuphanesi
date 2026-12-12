import SwiftUI

/// The seven-segment digits of the app's clocks: the same shapes as src/segments.js.
struct SegmentClock: View {
    let text: String
    var color: Color = .white
    var ghost = false // the unlit bars, faintly, as on a real display

    static let w: CGFloat = 70, h: CGFloat = 114, t: CGFloat = 16, gap: CGFloat = 1.8, slant: CGFloat = 0.13
    static let step: CGFloat = 84, colon: CGFloat = 34 // w + 14, t + 18
    private static let lit = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg"]

    private static func points(_ list: [(CGFloat, CGFloat)]) -> [CGPoint] { list.map { CGPoint(x: $0.0, y: $0.1) } }

    private static let bars: [(Character, [CGPoint])] = {
        let m: CGFloat = h / 2, half: CGFloat = t / 2, g: CGFloat = gap
        let right: CGFloat = w - t, low: CGFloat = h - t
        var all: [(Character, [CGPoint])] = []
        all.append(("a", points([(g, 0), (w - g, 0), (right - g, t), (t + g, t)])))
        all.append(("b", points([(w, g), (w, m - g), (w - half, m - g), (right, m - half - g), (right, t + g)])))
        all.append(("c", points([(w, m + g), (w, h - g), (right, low - g), (right, m + half + g), (w - half, m + g)])))
        all.append(("d", points([(t + g, low), (right - g, low), (w - g, h), (g, h)])))
        all.append(("e", points([(0, m + g), (half, m + g), (t, m + half + g), (t, low - g), (0, h - g)])))
        all.append(("f", points([(0, g), (t, t + g), (t, m - half - g), (half, m - g), (0, m - g)])))
        all.append(("g", points([(half + g, m), (t + g, m - half), (right - g, m - half), (w - half - g, m), (right - g, m + half), (t + g, m + half)])))
        return all
    }()

    static func width(of text: String) -> CGFloat {
        let cells: CGFloat = text.reduce(0) { $0 + ($1 == ":" ? colon : step) }
        return cells - (step - w) + h * slant
    }

    var body: some View {
        Canvas { context, size in
            let scale = size.width / Self.width(of: text)
            var x: CGFloat = 0
            var path = Path()
            var unlit = Path()
            func add(_ corners: [CGPoint], to path: inout Path) {
                path.addLines(corners.map { corner in
                    let lean = (Self.h - corner.y) * Self.slant
                    return CGPoint(x: (x + corner.x + lean) * scale, y: corner.y * scale)
                })
                path.closeSubpath()
            }
            for character in text {
                if let digit = character.wholeNumberValue {
                    let on = Self.lit[digit]
                    for (name, corners) in Self.bars {
                        if on.contains(name) { add(corners, to: &path) } else if ghost { add(corners, to: &unlit) }
                    }
                    x += Self.step
                } else {
                    for y in [Self.h * 0.24, Self.h * 0.62] {
                        add(Self.points([(0, y), (Self.t, y), (Self.t, y + Self.t), (0, y + Self.t)]), to: &path)
                    }
                    x += Self.colon
                }
            }
            if ghost { context.fill(unlit, with: .color(color.opacity(0.09))) }
            context.fill(path, with: .color(color))
        }
        .aspectRatio(Self.width(of: text) / Self.h, contentMode: .fit)
        .accessibilityElement()
        .accessibilityLabel(text)
    }
}
