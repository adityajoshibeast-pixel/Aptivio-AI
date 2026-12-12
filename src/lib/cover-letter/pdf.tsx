import React from "react";
import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import type { CoverLetterRecord } from "@/types";

const styles = StyleSheet.create({
  page: {
    paddingTop: 64,
    paddingBottom: 64,
    paddingHorizontal: 68,
    backgroundColor: "#FFFFFF",
    color: "#1E293B",
    fontFamily: "Times-Roman",
    fontSize: 11,
    lineHeight: 1.55,
  },
  title: { fontFamily: "Helvetica-Bold", fontSize: 17, color: "#172554", marginBottom: 8 },
  details: { fontFamily: "Helvetica", fontSize: 9, color: "#64748B", marginBottom: 26 },
  greeting: { marginBottom: 14 },
  paragraph: { marginBottom: 13, textAlign: "justify" },
  closing: { marginTop: 4, marginBottom: 26 },
});

function CoverLetterPdf({ letter }: { letter: CoverLetterRecord }) {
  return (
    <Document title={letter.title} author="Aptivio AI user">
      <Page size="A4" style={styles.page} wrap>
        <Text style={styles.title}>{letter.title}</Text>
        <Text style={styles.details}>
          {[letter.job_title, letter.company_name].filter(Boolean).join(" | ")}
        </Text>
        <Text style={styles.greeting}>{letter.content.greeting}</Text>
        <View>
          {letter.content.paragraphs.map((paragraph, index) => (
            <Text key={index} style={styles.paragraph}>{paragraph}</Text>
          ))}
        </View>
        <Text style={styles.closing}>{letter.content.closing}</Text>
      </Page>
    </Document>
  );
}

export async function renderCoverLetterPdf(letter: CoverLetterRecord): Promise<Buffer> {
  return renderToBuffer(<CoverLetterPdf letter={letter} />);
}
