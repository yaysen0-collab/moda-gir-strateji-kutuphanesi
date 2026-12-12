import SwiftUI

/// The cassette of the lock screen: plum shell, lime label, and tape that really moves from the left reel to the right.
struct Cassette: View {
    enum Motion { case still, play, rewind }
    let progress: Double // 0–1: how much of the tape has been played
    let motion: Motion

    private static let size = CGSize(width: 168, height: 106)
    private static let reels = [CGPoint(x: 52, y: 51), CGPoint(x: 116, y: 51)]
    private static let lime = Color(red: 190 / 255, green: 242 / 255, blue: 100 / 255)
    private static let limeDeep = Color(red: 137 / 255, green: 196 / 255, blue: 52 / 255)
    private static let ink = Color(red: 20 / 255, green: 28 / 255, blue: 7 / 255)
    private static let shellTop = Color(red: 91 / 255, green: 74 / 255, blue: 158 / 255)
    private static let shellLow = Color(red: 41 / 255, green: 30 / 255, blue: 84 / 255)
    private static let tape = Color(red: 72 / 255, green: 50 / 255, blue: 44 / 255)

    var body: some View {
        GeometryReader { box in
            let scale = box.size.width / Self.size.width
            ZStack(alignment: .topLeading) {
                Canvas { context, _ in
                    context.scaleBy(x: scale, y: scale)
                    draw(&context)
                }
                ForEach(0..<2, id: \.self) { i in
                    Hub(motion: motion)
                        .id(motion) // a new motion starts its own animation
                        .frame(width: 25 * scale, height: 25 * scale)
                        .position(x: Self.reels[i].x * scale, y: Self.reels[i].y * scale)
                }
            }
        }
        .aspectRatio(Self.size.width / Self.size.height, contentMode: .fit)
        .accessibilityHidden(true)
    }

    private func draw(_ context: inout GraphicsContext) {
        func box(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ r: CGFloat) -> Path {
            Path(roundedRect: CGRect(x: x, y: y, width: w, height: h), cornerRadius: r, style: .continuous)
        }
        func disc(_ c: CGPoint, _ r: CGFloat) -> Path {
            Path(ellipseIn: CGRect(x: c.x - r, y: c.y - r, width: r * 2, height: r * 2))
        }
        // Shell, with light on its upper edge.
        let shell = box(1, 1, 166, 104, 10)
        context.fill(shell, with: .linearGradient(Gradient(colors: [Self.shellTop, Self.shellLow]), startPoint: .zero, endPoint: CGPoint(x: 0, y: 106)))
        context.stroke(shell, with: .linearGradient(Gradient(colors: [.white.opacity(0.55), .white.opacity(0.08)]), startPoint: .zero, endPoint: CGPoint(x: 0, y: 106)), lineWidth: 1.5)
        for c in [CGPoint(x: 8, y: 8), CGPoint(x: 160, y: 8), CGPoint(x: 8, y: 98), CGPoint(x: 160, y: 98)] {
            context.fill(disc(c, 2.2), with: .color(.black.opacity(0.45)))
        }
        // Label, with its writing lines and a stripe.
        context.fill(box(14, 9, 140, 69, 6), with: .linearGradient(Gradient(colors: [Self.lime, Self.limeDeep]), startPoint: CGPoint(x: 0, y: 9), endPoint: CGPoint(x: 0, y: 78)))
        context.fill(box(22, 16, 76, 2.6, 1.3), with: .color(Self.ink.opacity(0.75)))
        context.fill(box(22, 22, 48, 2.6, 1.3), with: .color(Self.ink.opacity(0.4)))
        context.fill(box(132, 15, 14, 10, 3), with: .color(Self.ink.opacity(0.8)))
        context.fill(Path(CGRect(x: 14, y: 71, width: 140, height: 2.5)), with: .color(Self.ink.opacity(0.35)))
        // Window: the two packs of tape.
        let window = box(24, 31, 120, 40, 20)
        context.fill(window, with: .color(Color(red: 13 / 255, green: 9 / 255, blue: 26 / 255)))
        var inside = context
        inside.clip(to: window)
        let parts = [1 - progress, progress]
        for (i, c) in Self.reels.enumerated() {
            let r = CGFloat((15 * 15 + (34 * 34 - 15 * 15) * parts[i]).squareRoot()) // the tape's area is what moves
            inside.fill(disc(c, r), with: .color(Self.tape))
            inside.stroke(disc(c, r), with: .color(.white.opacity(0.22)), lineWidth: 0.8)
            if r > 22 { inside.stroke(disc(c, (r + 15) / 2), with: .color(.white.opacity(0.09)), lineWidth: 0.8) }
        }
        context.stroke(window, with: .color(Self.ink.opacity(0.9)), lineWidth: 2)
        // The thick lower edge, with its holes.
        var foot = Path()
        foot.addLines([CGPoint(x: 33, y: 105), CGPoint(x: 39, y: 85), CGPoint(x: 129, y: 85), CGPoint(x: 135, y: 105)])
        context.fill(foot, with: .color(.black.opacity(0.28)))
        context.stroke(foot, with: .color(.white.opacity(0.2)), lineWidth: 1)
        for x in [54, 72, 96, 114] as [CGFloat] { context.fill(disc(CGPoint(x: x, y: 96), x == 54 || x == 114 ? 3.2 : 2.4), with: .color(.black.opacity(0.65))) }
    }

    /// The toothed wheel in the middle of a reel.
    private struct Hub: View {
        let motion: Motion
        @State private var angle = 0.0

        var body: some View {
            Canvas { context, size in
                let r = size.width / 2, c = CGPoint(x: r, y: r)
                let ring = Path(ellipseIn: CGRect(x: 0, y: 0, width: size.width, height: size.height))
                context.fill(ring, with: .color(Color(red: 245 / 255, green: 241 / 255, blue: 1)))
                let hole = r * 0.68
                context.fill(Path(ellipseIn: CGRect(x: c.x - hole, y: c.y - hole, width: hole * 2, height: hole * 2)), with: .color(Color(red: 24 / 255, green: 17 / 255, blue: 46 / 255)))
                for i in 0..<6 {
                    let a = Double(i) * .pi / 3
                    var tooth = Path()
                    tooth.move(to: CGPoint(x: c.x + cos(a) * hole * 1.05, y: c.y + sin(a) * hole * 1.05))
                    tooth.addLine(to: CGPoint(x: c.x + cos(a) * hole * 0.5, y: c.y + sin(a) * hole * 0.5))
                    context.stroke(tooth, with: .color(Color(red: 245 / 255, green: 241 / 255, blue: 1)), style: StrokeStyle(lineWidth: r * 0.2, lineCap: .round))
                }
            }
            .rotationEffect(.degrees(angle))
            .animation(animation, value: angle)
            .onAppear {
                switch motion {
                case .still: break
                case .play: angle = 360
                case .rewind: angle = -1800
                }
            }
        }

        private var animation: Animation? {
            switch motion {
            case .still: return nil
            case .play: return .linear(duration: 6).repeatForever(autoreverses: false)
            case .rewind: return .easeIn(duration: 1.6)
            }
        }
    }
}
