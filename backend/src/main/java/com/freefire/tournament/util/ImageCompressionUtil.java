package com.freefire.tournament.util;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageOutputStream;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.util.Base64;
import java.util.Iterator;

/**
 * Downscales and JPEG-compresses oversized base64 data-URL screenshots so database storage
 * and egress remain small without external native dependencies.
 */
public final class ImageCompressionUtil {
    public static final int DEFAULT_MAX_CHARS = 110_000;
    public static final int DEFAULT_MAX_DIMENSION = 720;

    static {
        System.setProperty("java.awt.headless", "true");
    }

    private ImageCompressionUtil() {
    }

    public static String compressDataUrlIfOversized(String dataUrl) {
        return compressDataUrlIfOversized(dataUrl, DEFAULT_MAX_CHARS, DEFAULT_MAX_DIMENSION);
    }

    public static String compressDataUrlIfOversized(String dataUrl, int maxLengthChars, int maxDimensionPx) {
        if (dataUrl == null || dataUrl.length() <= maxLengthChars || !dataUrl.startsWith("data:image/")) {
            return dataUrl;
        }
        int comma = dataUrl.indexOf(',');
        if (comma < 0) {
            return dataUrl;
        }
        try {
            byte[] rawBytes = Base64.getDecoder().decode(dataUrl.substring(comma + 1));
            BufferedImage source = ImageIO.read(new ByteArrayInputStream(rawBytes));
            if (source == null) {
                return dataUrl;
            }
            int width = source.getWidth();
            int height = source.getHeight();
            double scale = Math.min(1.0, (double) maxDimensionPx / Math.max(width, height));
            int targetW = Math.max(1, (int) Math.round(width * scale));
            int targetH = Math.max(1, (int) Math.round(height * scale));

            BufferedImage rgbImage = new BufferedImage(targetW, targetH, BufferedImage.TYPE_INT_RGB);
            Graphics2D g = rgbImage.createGraphics();
            try {
                g.setColor(Color.BLACK);
                g.fillRect(0, 0, targetW, targetH);
                g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
                g.drawImage(source, 0, 0, targetW, targetH, null);
            } finally {
                g.dispose();
            }

            byte[] encoded = encodeJpeg(rgbImage, 0.72f);
            if (encoded.length > (maxLengthChars * 3) / 4) {
                encoded = encodeJpeg(rgbImage, 0.52f);
            }
            String compressed = "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(encoded);
            return compressed.length() < dataUrl.length() ? compressed : dataUrl;
        } catch (Throwable ignored) {
            return dataUrl;
        }
    }

    private static byte[] encodeJpeg(BufferedImage image, float quality) throws Exception {
        Iterator<ImageWriter> writers = ImageIO.getImageWritersByFormatName("jpeg");
        if (!writers.hasNext()) {
            throw new IllegalStateException("No JPEG writer available");
        }
        ImageWriter writer = writers.next();
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (ImageOutputStream ios = ImageIO.createImageOutputStream(baos)) {
            writer.setOutput(ios);
            ImageWriteParam param = writer.getDefaultWriteParam();
            if (param.canWriteCompressed()) {
                param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
                param.setCompressionQuality(quality);
            }
            writer.write(null, new IIOImage(image, null, null), param);
        } finally {
            writer.dispose();
        }
        return baos.toByteArray();
    }
}
