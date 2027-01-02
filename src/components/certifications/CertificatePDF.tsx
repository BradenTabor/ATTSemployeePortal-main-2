/**
 * Client-side PDF certificate generation with @react-pdf/renderer.
 * CANOPY / ORBITAL: warm paper, ink, hairlines, and square frame ticks.
 *
 * If @react-pdf/renderer conflicts with the build (e.g. Node-only deps in Vite),
 * alternative: render certificate content in a hidden div with print-only CSS
 * and trigger window.print() or use jspdf + html2canvas for a one-off PDF.
 */

import {
  Document,
  Page,
  View,
  Text,
  StyleSheet,
} from "@react-pdf/renderer";
import type { CertificatePDFData } from "./certificatePDFDownload";

// Optional: register a font for a more formal look (fallback to Helvetica)
const styles = StyleSheet.create({
  page: {
    padding: 48,
    backgroundColor: "#EFEEEA",
    color: "#272625",
    fontFamily: "Helvetica",
  },
  border: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#A6A39D",
    borderRadius: 0,
    padding: 32,
  },
  innerBorder: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#DDDAD3",
    borderRadius: 0,
    padding: 28,
  },
  tick: {
    position: "absolute",
    width: 8,
    height: 8,
    borderColor: "#272625",
  },
  tickTopLeft: { top: 0, left: 0, borderTopWidth: 1, borderLeftWidth: 1 },
  tickTopRight: { top: 0, right: 0, borderTopWidth: 1, borderRightWidth: 1 },
  tickBottomLeft: { bottom: 0, left: 0, borderBottomWidth: 1, borderLeftWidth: 1 },
  tickBottomRight: { bottom: 0, right: 0, borderBottomWidth: 1, borderRightWidth: 1 },
  title: {
    fontSize: 28,
    color: "#272625",
    textAlign: "left",
    marginBottom: 8,
    fontWeight: "bold",
  },
  subtitle: {
    fontSize: 11,
    fontFamily: "Courier",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: "#6A6966",
    textAlign: "left",
    marginBottom: 32,
  },
  name: {
    fontSize: 20,
    color: "#272625",
    textAlign: "left",
    marginBottom: 24,
    fontWeight: "bold",
  },
  certName: {
    fontSize: 20,
    fontFamily: "Times-Italic",
    color: "#272625",
    textAlign: "left",
    marginBottom: 20,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 0,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#DDDAD3",
  },
  label: {
    fontSize: 11,
    fontFamily: "Courier",
    textTransform: "uppercase",
    color: "#6A6966",
  },
  value: {
    fontSize: 11,
    color: "#272625",
  },
  divider: {
    height: 1,
    backgroundColor: "#A6A39D",
    marginVertical: 20,
  },
  verification: {
    marginTop: 24,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#DDDAD3",
  },
  verificationLabel: {
    fontSize: 11,
    fontFamily: "Courier",
    textTransform: "uppercase",
    color: "#6A6966",
    textAlign: "left",
    marginBottom: 8,
  },
  verificationCode: {
    fontSize: 12,
    color: "#272625",
    textAlign: "left",
    fontFamily: "Courier-Bold",
    marginBottom: 6,
  },
  verificationUrl: {
    fontSize: 9,
    color: "#6A6966",
    textAlign: "left",
  },
  footer: {
    position: "absolute",
    bottom: 32,
    left: 48,
    right: 48,
    textAlign: "left",
    fontSize: 8,
    color: "#6A6966",
  },
});

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

function CertificateDocument({ data }: { data: CertificatePDFData }) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.border}>
          <View style={[styles.tick, styles.tickTopLeft]} />
          <View style={[styles.tick, styles.tickTopRight]} />
          <View style={[styles.tick, styles.tickBottomLeft]} />
          <View style={[styles.tick, styles.tickBottomRight]} />
          <View style={styles.innerBorder}>
            <Text style={styles.title}>Certificate of Completion</Text>
            <Text style={styles.subtitle}>All Terrain Tree Service</Text>

            <Text style={styles.name}>{data.fullName}</Text>
            <Text style={styles.certName}>{data.certificationName}</Text>

            <View style={styles.divider} />

            <View style={styles.row}>
              <Text style={styles.label}>Date passed</Text>
              <Text style={styles.value}>{formatDate(data.certifiedAt)}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Expiration date</Text>
              <Text style={styles.value}>{formatDate(data.expiresAt)}</Text>
            </View>

            <View style={styles.verification}>
              <Text style={styles.verificationLabel}>Verification code</Text>
              <Text style={styles.verificationCode}>{data.verificationCode}</Text>
              <Text style={styles.verificationUrl}>{data.verificationUrl}</Text>
            </View>
          </View>
        </View>
        <Text style={styles.footer}>
          This certificate can be verified at the URL above. Issued by ATTS.
        </Text>
      </Page>
    </Document>
  );
}

export { CertificateDocument };
