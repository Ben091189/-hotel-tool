import { useState, useCallback } from "react";

const AMENITIES = {
  Accessibility: [
    "Barrierefrei", "Behindertengerecht", "Rohlstuhlgerecht", "Rollstuhlgeeignetes Zimmer", "Test Amenities manu"
  ],
  Accommodation: [
    "Allergikerfreundliches Zimmer", "Aufzug", "Babybett", "Bademantel",
    "Badezimmer auf dem Flur", "Balkon", "Barrierefrei", "Begehbare Dusche",
    "Bergblick", "Bettwäsche und Handtücher", "Bidet", "Bügeleisen",
    "Dusche", "Feuerstelle vor Ort", "Flachbildfernseher", "Fußbodenheizung im Badezimmer",
    "Föhn", "Handtücher", "Haustiere", "Heizung",
    "Hunde Erlaubt", "Hunde nicht erlaubt", "Kaffeemaschine", "Kinder erlaubt",
    "Kinderhochstuhl", "Klimaanlage", "Kostenfreie Toilettenartikel", "Küche",
    "Kühlschrank", "Ladestation für Laptops", "Leselicht", "Meerblick",
    "Minibar", "Nichtraucher", "Nichtraucherzimmer", "Radio",
    "Regendusche", "SKY TV", "Safe", "Schreibtisch",
    "Sitzecke", "Smart TV", "Sofa", "Tablet PC",
    "Teekocher", "Telefon", "Terrasse", "Tägliche Zimmerreinigung",
    "Voll ausgestattete Küche", "Weckruf", "Wlan", "Wlan (kostenlos)",
    "Zimmerservice", "whirlpool"
  ],
  FoodAndBeverage: [
    "Bar", "Frühstück", "Halbpension", "Kochmöglichkeiten",
    "Lunchpaket", "Ohne Verpflegung", "Regionale Küche", "Restaurant",
    "Vollpension", "Weinprobe"
  ],
  Healthcare: [
    "Konzession für Fint...", "Test123"
  ],
  Leisure: [
    "Außenpool", "Beheiztes Außensc...", "E-bike Verleih", "Fahrradverleih",
    "Fitnessraum", "Garten", "Golf", "Jacuzzi",
    "Nordic walking - W...", "Sauna", "Schwimmbad", "Solarium",
    "Spielplatz", "Spielzimmer", "Sport und Bewegun...", "Terrasse",
    "Wandern", "Wassersport", "Wellnessbereich", "Wintersport",
    "Zugang zum Schwi..."
  ],
  ServicesAndFacilities: [
    "24-Stunden-Rezepti...", "Concierge", "Konferenzraum", "Parken im Freien",
    "Parkplätze vor Ort"
  ],
  UtilitiesAndServices: [
    "Luftreiniger", "Möbel aus Naturholz", "Nachtwächter", "PC zur Internetnut...",
    "Schuhputzen", "Tablet-PC", "Wohnmobile erlaubt"
  ]
};

const categoryLabels = {
  Accessibility: "Barrierefreiheit",
  Accommodation: "Unterkunft",
  FoodAndBeverage: "Essen & Trinken",
  Healthcare: "Gesundheit",
  Leisure: "Freizeit",
  ServicesAndFacilities: "Services & Einrichtungen",
  UtilitiesAndServices: "Dienstleistungen"
};

const categoryColors = {
  Accessibility: "#3B82F6",
  Accommodation: "#8B5CF6",
  FoodAndBeverage: "#F59E0B",
  Healthcare: "#10B981",
  Leisure: "#EF4444",
  ServicesAndFacilities: "#06B6D4",
  UtilitiesAndServices: "#F97316"
};

const OPENAI_API_KEY = process.env.REACT_APP_OPENAI_API_KEY;

export default function HotelAmenityTool() {
  const [url, setUrl] = useState("");
  const [manualText, setManualText] = useState("");
  const [inputMode, setInputMode] = useState("url");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const [expandedCats, setExpandedCats] = useState({});

  const analyzeHotel = useCallback(async () => {
    const input = inputMode === "url" ? url.trim() : manualText.trim();
    if (!input) return;

    setLoading(true);
    setError("");
    setResults(null);

    const allAmenities = Object.entries(AMENITIES).flatMap(([cat, items]) =>
      items.map(item => `${cat}::${item}`)
    ).join("\n");

    const systemPrompt = `Du bist ein Experte für Hotel-Ausstattungsmerkmale. Analysiere Hotel-Webseiten und erkenne welche Merkmale vorhanden sind. Antworte immer NUR mit validem JSON, kein Text davor oder danach.`;

    const userPrompt = inputMode === "url"
      ? `Besuche diese Hotel-Webseite und analysiere alle verfügbaren Seiten: ${input}\n\nPrüfe welche der folgenden Ausstattungsmerkmale für das gesamte Hotel verfügbar sind:\n\n${allAmenities}\n\nAntworte NUR mit diesem JSON:\n{"detected": ["Kategorie::Merkmal", ...], "hotelName": "Name", "summary": "Kurze Zusammenfassung"}`
      : `Analysiere folgenden Hoteltext:\n\n${input}\n\nWelche dieser Merkmale werden erwähnt:\n\n${allAmenities}\n\nAntworte NUR mit diesem JSON:\n{"detected": ["Kategorie::Merkmal", ...], "hotelName": "Name falls erkennbar", "summary": "Kurze Zusammenfassung"}`;

    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: "gpt-4o",
          max_tokens: 2000,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt }
          ]
        })
      });

      const data = await response.json();
      if (data.error) throw new Error(data.error.message);

      const text = data.choices?.[0]?.message?.content || "";
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("Keine strukturierte Antwort erhalten");

      const parsed = JSON.parse(jsonMatch[0]);

      const grouped = {};
      for (const key of (parsed.detected || [])) {
        const [cat, item] = key.split("::");
        if (!grouped[cat]) grouped[cat] = [];
        if (item) grouped[cat].push(item);
      }

      setResults({ ...parsed, grouped });
      const initExpanded = {};
      Object.keys(grouped).forEach(k => initExpanded[k] = true);
      setExpandedCats(initExpanded);
    } catch (e) {
      setError("Analyse fehlgeschlagen: " + e.message);
    } finally {
      setLoading(false);
    }
  }, [url, manualText, inputMode]);

  const totalDetected = results ? Object.values(results.grouped || {}).flat().length : 0;
  const totalPossible = Object.values(AMENITIES).flat().length;

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #0f0c29, #302b63, #24243e)",
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      color: "#e2e8f0",
      padding: "0"
    }}>
      <div style={{
        background: "rgba(255,255,255,0.04)",
        backdropFilter: "blur(20px)",
        borderBottom: "1px solid rgba(255,255,255,0.08)",
        padding: "24px 40px",
        display: "flex",
        alignItems: "center",
        gap: "16px"
      }}>
        <div style={{
          width: 44, height: 44,
          background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
          borderRadius: 12,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 22
        }}>🏨</div>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, letterSpacing: "-0.3px" }}>
            Hotel Amenity Analyzer
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: "rgba(255,255,255,0.45)", marginTop: 2 }}>
            KI-gestützte Ausstattungserkennung für Hotel-Webseiten
          </p>
        </div>
      </div>

      <div style={{ maxWidth: 1000, margin: "0 auto", padding: "40px 24px" }}>
        <div style={{
          background: "rgba(255,255,255,0.06)",
          backdropFilter: "blur(20px)",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: 20,
          padding: "32px",
          marginBottom: 32
        }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
            {[["url", "🔗 URL eingeben"], ["text", "📋 Text einfügen"]].map(([mode, label]) => (
              <button
                key={mode}
                onClick={() => setInputMode(mode)}
                style={{
                  padding: "8px 18px",
                  borderRadius: 10,
                  border: "none",
                  cursor: "pointer",
                  fontWeight: 600,
                  fontSize: 13,
                  background: inputMode === mode
                    ? "linear-gradient(135deg, #6366f1, #8b5cf6)"
                    : "rgba(255,255,255,0.08)",
                  color: inputMode === mode ? "#fff" : "rgba(255,255,255,0.6)",
                }}
              >{label}</button>
            ))}
          </div>

          {inputMode === "url" ? (
            <div style={{ display: "flex", gap: 12 }}>
              <input
                value={url}
                onChange={e => setUrl(e.target.value)}
                onKeyDown={e => e.key === "Enter" && analyzeHotel()}
                placeholder="https://www.hotel-beispiel.de"
                style={{
                  flex: 1, padding: "14px 18px", borderRadius: 12,
                  border: "1px solid rgba(255,255,255,0.15)",
                  background: "rgba(255,255,255,0.07)",
                  color: "#e2e8f0", fontSize: 15, outline: "none"
                }}
              />
              <button
                onClick={analyzeHotel}
                disabled={loading || !url.trim()}
                style={{
                  padding: "14px 28px", borderRadius: 12, border: "none",
                  cursor: loading || !url.trim() ? "not-allowed" : "pointer",
                  background: loading || !url.trim() ? "rgba(255,255,255,0.1)" : "linear-gradient(135deg, #6366f1, #8b5cf6)",
                  color: "#fff", fontWeight: 700, fontSize: 15, whiteSpace: "nowrap",
                  opacity: loading || !url.trim() ? 0.5 : 1
                }}
              >
                {loading ? "⏳ Analysiere..." : "🔍 Analysieren"}
              </button>
            </div>
          ) : (
            <div>
              <textarea
                value={manualText}
                onChange={e => setManualText(e.target.value)}
                placeholder="Hier den Text der Hotel-Webseite einfügen..."
                rows={6}
                style={{
                  width: "100%", padding: "14px 18px", borderRadius: 12,
                  border: "1px solid rgba(255,255,255,0.15)",
                  background: "rgba(255,255,255,0.07)",
                  color: "#e2e8f0", fontSize: 14, outline: "none",
                  resize: "vertical", boxSizing: "border-box", marginBottom: 12
                }}
              />
              <button
                onClick={analyzeHotel}
                disabled={loading || !manualText.trim()}
                style={{
                  padding: "14px 28px", borderRadius: 12, border: "none",
                  cursor: loading || !manualText.trim() ? "not-allowed" : "pointer",
                  background: loading || !manualText.trim() ? "rgba(255,255,255,0.1)" : "linear-gradient(135deg, #6366f1, #8b5cf6)",
                  color: "#fff", fontWeight: 700, fontSize: 15,
                  opacity: loading || !manualText.trim() ? 0.5 : 1
                }}
              >
                {loading ? "⏳ Analysiere..." : "🔍 Analysieren"}
              </button>
            </div>
          )}
        </div>

        {loading && (
          <div style={{ textAlign: "center", padding: "60px 0" }}>
            <div style={{
              width: 60, height: 60,
              border: "3px solid rgba(99,102,241,0.2)",
              borderTop: "3px solid #6366f1",
              borderRadius: "50%",
              margin: "0 auto 20px",
              animation: "spin 1s linear infinite"
            }} />
            <p style={{ color: "rgba(255,255,255,0.5)", fontSize: 15 }}>
              KI analysiert die Hotel-Webseite...
            </p>
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        )}

        {error && (
          <div style={{
            background: "rgba(239,68,68,0.15)",
            border: "1px solid rgba(239,68,68,0.3)",
            borderRadius: 12, padding: "16px 20px",
            color: "#fca5a5", marginBottom: 24
          }}>⚠️ {error}</div>
        )}

        {results && (
          <div>
            <div style={{
              background: "rgba(99,102,241,0.15)",
              border: "1px solid rgba(99,102,241,0.3)",
              borderRadius: 16, padding: "24px 28px",
              marginBottom: 24, display: "flex",
              flexWrap: "wrap", gap: 24, alignItems: "center"
            }}>
              <div>
                <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", marginBottom: 4 }}>Hotel</div>
                <div style={{ fontSize: 20, fontWeight: 700 }}>{results.hotelName || "Unbekannt"}</div>
              </div>
              <div style={{ marginLeft: "auto", textAlign: "right" }}>
                <div style={{ fontSize: 36, fontWeight: 800, color: "#818cf8" }}>
                  {totalDetected}
                  <span style={{ fontSize: 18, color: "rgba(255,255,255,0.4)", fontWeight: 400 }}>/{totalPossible}</span>
                </div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.5)" }}>Merkmale erkannt</div>
              </div>
              {results.summary && (
                <div style={{
                  width: "100%", fontSize: 14,
                  color: "rgba(255,255,255,0.65)",
                  borderTop: "1px solid rgba(255,255,255,0.08)",
                  paddingTop: 16
                }}>{results.summary}</div>
              )}
            </div>

            {Object.entries(AMENITIES).map(([cat, allItems]) => {
              const detected = results.grouped[cat] || [];
              const isExpanded = expandedCats[cat];
              const color = categoryColors[cat];
              return (
                <div key={cat} style={{
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: 16, marginBottom: 12, overflow: "hidden"
                }}>
                  <div
                    onClick={() => setExpandedCats(p => ({ ...p, [cat]: !p[cat] }))}
                    style={{
                      padding: "16px 24px", display: "flex",
                      alignItems: "center", gap: 12,
                      cursor: "pointer", userSelect: "none"
                    }}
                  >
                    <div style={{ width: 10, height: 10, borderRadius: "50%", background: color, flexShrink: 0 }} />
                    <span style={{ fontWeight: 600, fontSize: 15 }}>{categoryLabels[cat]}</span>
                    <div style={{
                      marginLeft: "auto",
                      background: detected.length > 0 ? `${color}30` : "rgba(255,255,255,0.06)",
                      color: detected.length > 0 ? color : "rgba(255,255,255,0.3)",
                      padding: "3px 10px", borderRadius: 20, fontSize: 13, fontWeight: 600
                    }}>
                      {detected.length} / {allItems.length}
                    </div>
                    <span style={{ color: "rgba(255,255,255,0.3)", fontSize: 12 }}>{isExpanded ? "▲" : "▼"}</span>
                  </div>
                  {isExpanded && (
                    <div style={{
                      padding: "4px 24px 20px",
                      display: "flex", flexWrap: "wrap", gap: 8,
                      borderTop: "1px solid rgba(255,255,255,0.05)"
                    }}>
                      {allItems.map(item => {
                        const isFound = detected.includes(item);
                        return (
                          <span key={item} style={{
                            padding: "5px 12px", borderRadius: 8, fontSize: 13,
                            fontWeight: isFound ? 600 : 400,
                            background: isFound ? `${color}25` : "rgba(255,255,255,0.04)",
                            color: isFound ? color : "rgba(255,255,255,0.3)",
                            border: `1px solid ${isFound ? color + "50" : "rgba(255,255,255,0.08)"}`,
                            display: "flex", alignItems: "center", gap: 5
                          }}>
                            {isFound ? "✓" : "○"} {item}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            <div style={{ textAlign: "center", marginTop: 24 }}>
              <button
                onClick={() => {
                  const output = {};
                  Object.entries(results.grouped).forEach(([cat, items]) => { output[cat] = items; });
                  navigator.clipboard.writeText(JSON.stringify(output, null, 2));
                }}
                style={{
                  padding: "12px 24px", borderRadius: 12,
                  border: "1px solid rgba(255,255,255,0.15)",
                  background: "rgba(255,255,255,0.07)",
                  color: "rgba(255,255,255,0.7)",
                  cursor: "pointer", fontSize: 14, fontWeight: 600
                }}
              >📋 Ergebnis als JSON kopieren</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}