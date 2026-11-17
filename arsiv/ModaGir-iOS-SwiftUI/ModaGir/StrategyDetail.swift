import SwiftUI

struct StrategyDetail: View {
    let strategy: Strategy
    @EnvironmentObject private var notebook: Notebook
    @State private var selected = Step.discover
    @State private var showsWorksheet = false
    @State private var note = ""
    @State private var noteSaved = false

    private enum Step: String, CaseIterable, Identifiable {
        case discover = "Keşfet"
        case understand = "Anla"
        case adapt = "Kendine uyarla"
        case practice = "Dene"
        var id: String { rawValue }
    }

    private var stepText: String {
        switch selected {
        case .discover: strategy.discover
        case .understand: strategy.understand
        case .adapt: strategy.adapt
        case .practice: strategy.practice
        }
    }

    private var isFavorite: Bool { notebook.favorites.contains(strategy.id) }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                VStack(alignment: .leading, spacing: 8) {
                    Text("\(strategy.category.title) · \(strategy.minutes) dk")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Palette.purple)
                    Text(strategy.title)
                        .font(.largeTitle.bold())
                        .accessibilityAddTraits(.isHeader)
                    Text(strategy.summary)
                        .font(.body)
                        .foregroundStyle(.secondary)
                    if !strategy.person.isEmpty {
                        Text("Kaynak kişi · \(strategy.person)").font(.footnote.weight(.medium))
                    }
                    if strategy.sample {
                        Text("Örnek içerik").font(.caption).foregroundStyle(.secondary)
                    }
                }

                StrategyArt(strategy: strategy)
                    .frame(height: 170)
                    .clipShape(.rect(cornerRadius: 22))

                stepPicker
                VStack(alignment: .leading, spacing: 10) {
                    Text(selected.rawValue)
                        .font(.title2.bold())
                        .accessibilityAddTraits(.isHeader)
                    Text(stepText)
                        .textSelection(.enabled)
                        .lineSpacing(4)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .padding(18)
                .background(.white, in: RoundedRectangle(cornerRadius: 16))

                if selected == .practice {
                    practiceTools
                }
                if !strategy.source.isEmpty || strategy.sourceURL != nil {
                    VStack(alignment: .leading, spacing: 7) {
                        Text("Kaynaklar").font(.headline).accessibilityAddTraits(.isHeader)
                        if !strategy.source.isEmpty { Text(strategy.source).font(.subheadline) }
                        if let url = strategy.sourceURL, url.scheme == "https" {
                            Link("Kaynağı aç ↗", destination: url).font(.subheadline.weight(.semibold))
                        }
                    }
                }
            }
            .readerPadding()
        }
        .background(Palette.paper.ignoresSafeArea())
        .scrollDismissesKeyboard(.interactively)
        .navigationTitle("Strateji")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button(isFavorite ? "Kaydı kaldır" : "Stratejiyi kaydet",
                       systemImage: isFavorite ? "bookmark.fill" : "bookmark") {
                    notebook.toggle(strategy.id)
                }
                .labelStyle(.iconOnly)
            }
        }
        .onAppear { note = notebook.notes[strategy.id, default: ""] }
        .sheet(isPresented: $showsWorksheet) {
            WorksheetView(strategy: strategy)
        }
    }

    private var stepPicker: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 6) {
                ForEach(Step.allCases) { stepButton($0) }
            }
            VStack(alignment: .leading, spacing: 6) {
                ForEach(Step.allCases) { stepButton($0) }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Stratejinin adımları")
    }

    private func stepButton(_ step: Step) -> some View {
        Button {
            selected = step
        } label: {
            Text(step.rawValue)
                .font(.subheadline.weight(.semibold))
                .fixedSize(horizontal: true, vertical: false)
                .padding(.horizontal, 10)
                .padding(.vertical, 8)
                .frame(minHeight: 44)
                .foregroundStyle(selected == step ? Color.white : Palette.ink)
                .background(selected == step ? Palette.purple : Palette.lavender, in: Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected == step ? .isSelected : [])
    }

    private var practiceTools: some View {
        VStack(alignment: .leading, spacing: 11) {
            Text("Deneme notun").font(.headline)
            TextField("Bugün neyi deneyeceksin?", text: $note, axis: .vertical)
                .lineLimit(3...7)
                .padding(11)
                .background(.white, in: RoundedRectangle(cornerRadius: 12))
                .onChange(of: note) { noteSaved = false }
            Button("Notu kaydet", systemImage: "checkmark") {
                notebook.save(note, for: strategy.id)
                noteSaved = notebook.error == nil
            }
            .buttonStyle(.borderedProminent)
            if noteSaved {
                Text("Notun bu cihaza kaydedildi.").font(.footnote)
            }
            if !strategy.worksheet.isEmpty {
                Button("Çalışma kartını aç", systemImage: "doc.text") { showsWorksheet = true }
                    .buttonStyle(.bordered)
            }
        }
        .padding(18)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Palette.lime, in: RoundedRectangle(cornerRadius: 16))
    }
}

private struct WorksheetView: View {
    let strategy: Strategy
    @Environment(\.dismiss) private var dismiss

    private var worksheetText: String {
        let questions = strategy.worksheet.enumerated().map {
            "\($0.offset + 1). \($0.element)\n\n____________________________\n"
        }.joined(separator: "\n")
        return "\(strategy.title)\n\nModa Gir · Çalışma kartı\n\n\(questions)"
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    Text(strategy.title).font(.largeTitle.bold())
                    ForEach(Array(strategy.worksheet.enumerated()), id: \.offset) { number, question in
                        Text("\(number + 1). \(question)").font(.body)
                        Divider()
                    }
                    ShareLink(item: worksheetText) { Label("Çalışma kartını paylaş", systemImage: "square.and.arrow.up") }
                        .buttonStyle(.borderedProminent)
                }
                .readerPadding()
            }
            .background(Palette.paper.ignoresSafeArea())
            .navigationTitle("Çalışma kartı")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Bitti") { dismiss() } }
            }
        }
    }
}
