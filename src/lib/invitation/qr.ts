import "server-only";
import QRCode from "qrcode";

/**
 * Contenido del QR del pase: solo el pass_code (distinto del token de la invitación).
 * Quien escanee una captura con la cámara del celular no obtiene acceso a nada;
 * el escáner del check-in (fase 6) lo reconoce por el prefijo.
 */
export const passQrPayload = (passCode: string) => `INV1:${passCode}`;

export function passQrSvg(passCode: string, color = "#2E2A24"): Promise<string> {
  return QRCode.toString(passQrPayload(passCode), {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 1,
    color: { dark: color, light: "#00000000" },
  });
}

export function passQrDataUrl(passCode: string, color = "#2E2A24"): Promise<string> {
  return QRCode.toDataURL(passQrPayload(passCode), {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 640,
    color: { dark: color, light: "#ffffffff" },
  });
}
