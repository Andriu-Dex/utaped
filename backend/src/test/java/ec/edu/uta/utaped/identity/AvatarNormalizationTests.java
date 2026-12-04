package ec.edu.uta.utaped.identity;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class AvatarNormalizationTests {
    private static byte[] encode(int width, int height, String format) throws Exception {
        var output = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB), format, output);
        return output.toByteArray();
    }

    @Test void landscapePngBecomesSquareJpeg() throws Exception {
        byte[] normalized = AvatarController.normalize(encode(640, 360, "png"));
        try (var input = ImageIO.createImageInputStream(new ByteArrayInputStream(normalized))) {
            assertEquals("JPEG", ImageIO.getImageReaders(input).next().getFormatName().toUpperCase());
        }
        var image = ImageIO.read(new ByteArrayInputStream(normalized));
        assertEquals(AvatarController.SIZE, image.getWidth());
        assertEquals(AvatarController.SIZE, image.getHeight());
    }

    @Test void rejectsUnsupportedFormatsGarbageAndOversizedDimensions() throws Exception {
        assertEquals(400, assertThrows(ResponseStatusException.class, () -> AvatarController.normalize(encode(10, 10, "gif"))).getStatusCode().value());
        assertEquals(400, assertThrows(ResponseStatusException.class, () -> AvatarController.normalize("<svg/>".getBytes())).getStatusCode().value());
        assertEquals(400, assertThrows(ResponseStatusException.class, () -> AvatarController.normalize(encode(AvatarController.MAX_SOURCE_SIDE + 1, 1, "png"))).getStatusCode().value());
    }
}
