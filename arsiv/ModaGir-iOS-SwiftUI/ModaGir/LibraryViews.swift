import SwiftUI
import UIKit

struct ModaGirRoot: View {
    let library: Library
    @StateObject private var notebook = Notebook()

    var body: some View {
        TabView {
            LibraryStack {
                DiscoverView(library: library)
            }
            .tabItem { Label("Keşfet", systemImage: "sparkle.magnifyingglass") }

            LibraryStack {
                CategoryIndex(strategies: library.strategies)
            }
            .tabItem { Label("Kategoriler", systemImage: "square.grid.2x2") }

            LibraryStack {
                NotebookView(strategies: library.strategies)
            }
            .tabItem { Label("Defterim", systemImage: "bookmark") }
        }
        .tint(Palette.purple)
        .environmentObject(notebook)
        .alert("Defterim", isPresented: Binding(
            get: { notebook.error != nil },
            set: { if !$0 { notebook.error = nil } }
        )) {
            Button("Tamam", role: .cancel) { notebook.error = nil }
        } message: {
            Text(notebook.error ?? "")
        }
    }
}

private struct LibraryStack<Content: View>: View {
    let content: Content

    init(@ViewBuilder content: () -> Content) {
        self.content = content()
    }

    var body: some View {
        NavigationStack {
            content.navigationDestination(for: Strategy.self) { strategy in
                StrategyDetail(strategy: strategy)
            }
        }
    }
}

struct DiscoverView: View {
    let library: Library
    @State private var query = ""
    @State private var showsAbout = false

    private var results: [Strategy] {
        library.strategies.filter { $0.matches(query) }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                hero
                search
                if !library.couldLoad {
                    ContentUnavailableView("Kütüphane açılamadı", systemImage: "books.vertical")
                } else if results.isEmpty {
                    ContentUnavailableView(
                        "Eşleşen strateji yok",
                        systemImage: "magnifyingglass",
                        description: Text("Başlığı, kişiyi veya daha kısa bir ifade yazmayı dene.")
                    )
                    if !query.isEmpty {
                        Button("Aramayı temizle") { query = "" }
                            .buttonStyle(.bordered)
                    }
                } else {
                    VStack(alignment: .leading, spacing: 12) {
                        Text(query.isEmpty ? "Stratejiler" : "Arama sonuçları")
                            .font(.title2.bold())
                            .accessibilityAddTraits(.isHeader)
                        ForEach(results) { strategy in
                            StrategyRow(strategy: strategy)
                        }
                    }
                }
            }
            .readerPadding()
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Palette.paper.ignoresSafeArea())
        .navigationTitle("Moda Gir")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarLeading) { BrandMark().accessibilityHidden(true) }
            ToolbarItem(placement: .topBarTrailing) {
                Button("Hakkımızda", systemImage: "info.circle") { showsAbout = true }
                    .labelStyle(.iconOnly)
            }
        }
        .sheet(isPresented: $showsAbout) { AboutView() }
    }

    private var hero: some View {
        VStack(alignment: .leading, spacing: 11) {
            Text("Küçük fikirler.").foregroundStyle(.white)
            Text("Gerçek denemeler.").foregroundStyle(Palette.lime)
            Text("Bir yöntem keşfet ve bugün kendi hayatında dene.")
                .font(.body)
                .foregroundStyle(.white.opacity(0.88))
                .padding(.top, 3)
        }
        .font(.largeTitle.weight(.heavy))
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(24)
        .background(
            LinearGradient(colors: [Palette.dark, Palette.purple], startPoint: .topLeading, endPoint: .bottomTrailing),
            in: RoundedRectangle(cornerRadius: 24)
        )
        .accessibilityElement(children: .combine)
    }

    private var search: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Bugün neye ihtiyacın var?").font(.headline)
            HStack(spacing: 10) {
                Image(systemName: "magnifyingglass")
                    .foregroundStyle(Palette.purple)
                    .accessibilityHidden(true)
                TextField("Bir ihtiyaç, başlık veya kişi", text: $query)
                    .accessibilityLabel("Strateji ara")
                    .submitLabel(.search)
                if !query.isEmpty {
                    Button("Aramayı temizle", systemImage: "xmark.circle.fill") { query = "" }
                        .labelStyle(.iconOnly)
                }
            }
            .padding(13)
            .background(.white, in: RoundedRectangle(cornerRadius: 14))
            .overlay { RoundedRectangle(cornerRadius: 14).strokeBorder(Palette.lavender, lineWidth: 1) }

            if query.isEmpty {
                ScrollView(.horizontal) {
                    HStack(spacing: 8) {
                        ForEach(suggestions, id: \.self) { suggestion in
                            Button(suggestion) { query = suggestion }
                                .font(.footnote.weight(.semibold))
                                .padding(.horizontal, 11)
                                .padding(.vertical, 8)
                                .background(Palette.lavender, in: Capsule())
                        }
                    }
                }
                .scrollIndicators(.hidden)
            }
        }
    }

    private var suggestions: [String] {
        var seen = Set<String>()
        return Array(library.strategies.compactMap { strategy -> String? in
            let phrase = strategy.intents.split(separator: ",", maxSplits: 1).first?
                .trimmingCharacters(in: .whitespacesAndNewlines)
            guard let phrase, !phrase.isEmpty, seen.insert(phrase).inserted else { return nil }
            return phrase
        }.prefix(3))
    }
}

private struct BrandMark: View {
    var body: some View {
        HStack(alignment: .center, spacing: 2.5) {
            ForEach(0..<3) { index in
                Capsule()
                    .fill(index == 2 ? Palette.lime : .white)
                    .frame(width: 3.5, height: 9 + CGFloat(index) * 4)
                    .rotationEffect(.degrees(22))
            }
        }
        .frame(width: 34, height: 34)
        .background(Palette.dark, in: RoundedRectangle(cornerRadius: 10))
    }
}

struct StrategyRow: View {
    let strategy: Strategy

    var body: some View {
        NavigationLink(value: strategy) {
            HStack(spacing: 13) {
                StrategyArt(strategy: strategy)
                    .frame(width: 63, height: 63)
                    .clipShape(.rect(cornerRadius: 13))
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 4) {
                    Text("\(strategy.category.title) · \(strategy.minutes) dk")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(Palette.purple)
                    Text(strategy.title)
                        .font(.headline)
                        .foregroundStyle(Palette.ink)
                    if strategy.sample {
                        Text("Örnek içerik")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                }
                Spacer(minLength: 3)
                Image(systemName: "arrow.up.right")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Palette.ink)
                    .frame(width: 29, height: 29)
                    .background(Palette.lime, in: Circle())
                    .accessibilityHidden(true)
            }
            .padding(11)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(.white, in: RoundedRectangle(cornerRadius: 17))
        }
        .buttonStyle(.plain)
    }
}

struct StrategyArt: View {
    let strategy: Strategy

    var body: some View {
        GeometryReader { proxy in
            if let image = coverImage {
                Image(uiImage: image)
                    .resizable()
                    .scaledToFill()
                    .frame(width: proxy.size.width, height: proxy.size.height)
                    .clipped()
                    .accessibilityLabel(strategy.imageDescription)
                    .accessibilityHidden(strategy.imageDescription.isEmpty)
            } else {
                ZStack {
                    strategy.category.color
                    Image(systemName: strategy.category.symbol)
                        .font(.system(size: min(proxy.size.width, proxy.size.height) * 0.40, weight: .medium))
                        .foregroundStyle(Palette.dark)
                }
                .accessibilityHidden(true)
            }
        }
    }

    private var coverImage: UIImage? {
        guard let image = strategy.image,
              let file = Bundle.main.url(forResource: image, withExtension: nil, subdirectory: "Content") else { return nil }
        return UIImage(contentsOfFile: file.path)
    }
}

struct CategoryIndex: View {
    let strategies: [Strategy]

    var body: some View {
        List(Category.allCases) { category in
            let matches = strategies.filter { $0.category == category }
            NavigationLink {
                ScrollView {
                    if matches.isEmpty {
                        ContentUnavailableView("Henüz strateji yok", systemImage: category.symbol)
                            .readerPadding()
                    } else {
                        VStack(spacing: 12) {
                            ForEach(matches) { StrategyRow(strategy: $0) }
                        }
                        .readerPadding()
                    }
                }
                .background(Palette.paper.ignoresSafeArea())
                .navigationTitle(category.title)
            } label: {
                HStack(spacing: 14) {
                    Image(systemName: category.symbol)
                        .frame(width: 43, height: 43)
                        .background(category.color, in: RoundedRectangle(cornerRadius: 11))
                        .accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 3) {
                        Text(category.title).font(.headline)
                        Text("\(matches.count) strateji").font(.caption).foregroundStyle(.secondary)
                    }
                }
            }
        }
        .navigationTitle("Kategoriler")
    }
}

struct NotebookView: View {
    let strategies: [Strategy]
    @EnvironmentObject private var notebook: Notebook

    private var saved: [Strategy] {
        strategies.filter { notebook.favorites.contains($0.id) || notebook.notes[$0.id] != nil }
    }

    var body: some View {
        ScrollView {
            if saved.isEmpty {
                ContentUnavailableView(
                    "Defterin boş",
                    systemImage: "bookmark",
                    description: Text("Bir stratejiyi kaydettiğinde veya deneme notu yazdığında burada görünür.")
                )
                .readerPadding()
            } else {
                VStack(alignment: .leading, spacing: 12) {
                    ForEach(saved) { strategy in
                        VStack(alignment: .leading, spacing: 7) {
                            StrategyRow(strategy: strategy)
                            if let note = notebook.notes[strategy.id] {
                                Text(note)
                                    .font(.subheadline)
                                    .foregroundStyle(.secondary)
                                    .lineLimit(2)
                                    .padding(.horizontal, 12)
                            }
                        }
                    }
                }
                .readerPadding()
            }
        }
        .background(Palette.paper.ignoresSafeArea())
        .navigationTitle("Defterim")
    }
}

private struct AboutView: View {
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    Text("Okuduğun bir fikirle ne yaparsın?").font(.largeTitle.bold())
                    Text("Moda Gir, kitaplardan ve insanların deneyimlerinden öğrendiğimiz yöntemleri günlük hayatta deneyebileceğimiz adımlara dönüştürür.")
                    Text("Bir yöntemi keşfet, neden işe yaradığını anla ve kendi koşullarına göre küçük bir deneme yap. İlk adımını bir deftere de yazabilirsin.")
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Kurucunun Notu").font(.title2.bold())
                        Text("Moda Gir’in kurucusu ve geliştiricisi").font(.subheadline)
                    }
                    .padding(18)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(Palette.lime, in: RoundedRectangle(cornerRadius: 16))
                }
                .readerPadding()
            }
            .background(Palette.paper.ignoresSafeArea())
            .navigationTitle("Hakkımızda")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Bitti") { dismiss() } }
            }
        }
    }
}

extension View {
    func readerPadding() -> some View {
        frame(maxWidth: 620, alignment: .leading)
            .padding(.horizontal, 18)
            .padding(.vertical, 20)
            .frame(maxWidth: .infinity)
            .foregroundStyle(Palette.ink)
    }
}
