package ec.edu.uta.utaped.identity;

import java.awt.Color;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.security.Principal;
import java.util.Map;
import java.util.Set;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/** The signed-in account's own profile photo. Uploads are decoded and re-encoded so only clean pixels are stored. */
@RestController
@RequestMapping("/api/auth/profile/avatar")
public class AvatarController {
    static final long MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
    static final int MAX_SOURCE_SIDE = 8000, SIZE = 256;
    private static final Set<String> FORMATS = Set.of("jpeg", "png");

    private final JdbcTemplate jdbc;
    private final Accounts accounts;
    public AvatarController(JdbcTemplate jdbc, Accounts accounts) { this.jdbc = jdbc; this.accounts = accounts; }

    @GetMapping public ResponseEntity<byte[]> get(Principal principal) {
        var id = accounts.current(principal.getName()).id();
        var image = jdbc.query("SELECT image FROM user_avatar WHERE user_id=?", (rs, n) -> rs.getBytes(1), id).stream().findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No hay foto de perfil."));
        // The client requests a versioned URL, so a private cache is safe and avoids refetching on every screen.
        return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).cacheControl(CacheControl.maxAge(java.time.Duration.ofDays(30)).cachePrivate()).body(image);
    }

    @PutMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE) public Map<String, Long> upload(@RequestPart MultipartFile file, Principal principal) throws IOException {
        var id = accounts.current(principal.getName()).id();
        if (file.isEmpty() || file.getSize() > MAX_UPLOAD_BYTES) throw invalid("La imagen debe pesar como máximo 5 MB.");
        var image = normalize(file.getBytes());
        var version = jdbc.queryForObject("""
            INSERT INTO user_avatar(user_id,image,updated_at) VALUES (?,?,now())
            ON CONFLICT(user_id) DO UPDATE SET image=EXCLUDED.image,updated_at=EXCLUDED.updated_at
            RETURNING (extract(epoch FROM updated_at)*1000)::bigint
            """, Long.class, id, image);
        return Map.of("avatarVersion", version);
    }

    @DeleteMapping @ResponseStatus(HttpStatus.NO_CONTENT) public void remove(Principal principal) {
        jdbc.update("DELETE FROM user_avatar WHERE user_id=?", accounts.current(principal.getName()).id());
    }

    /** Center-crops to a square and re-encodes as a 256 px JPEG; rejects non JPEG/PNG input and oversized dimensions before decoding pixels. */
    static byte[] normalize(byte[] bytes) throws IOException {
        BufferedImage source;
        try (var input = ImageIO.createImageInputStream(new java.io.ByteArrayInputStream(bytes))) {
            var readers = input == null ? null : ImageIO.getImageReaders(input);
            if (readers == null || !readers.hasNext()) throw invalid("Seleccione una imagen JPG o PNG.");
            var reader = readers.next();
            try {
                if (!FORMATS.contains(reader.getFormatName().toLowerCase(java.util.Locale.ROOT))) throw invalid("Seleccione una imagen JPG o PNG.");
                reader.setInput(input, true, true);
                int width = reader.getWidth(0), height = reader.getHeight(0);
                if (width > MAX_SOURCE_SIDE || height > MAX_SOURCE_SIDE) throw invalid("La imagen es demasiado grande.");
                // Decode only the centered square, subsampled to about twice the target size, so memory stays bounded (~1 MB raster).
                int side = Math.min(width, height), step = Math.max(1, side / (SIZE * 2));
                var param = reader.getDefaultReadParam();
                param.setSourceRegion(new java.awt.Rectangle((width - side) / 2, (height - side) / 2, side, side));
                param.setSourceSubsampling(step, step, 0, 0);
                source = reader.read(0, param);
            } catch (IOException | RuntimeException e) {
                if (e instanceof ResponseStatusException status) throw status;
                throw invalid("No se pudo leer la imagen.");
            } finally { reader.dispose(); }
        }
        int side = Math.min(source.getWidth(), source.getHeight());
        var target = new BufferedImage(SIZE, SIZE, BufferedImage.TYPE_INT_RGB);
        var graphics = target.createGraphics();
        try {
            graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            graphics.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            graphics.setColor(Color.WHITE);
            graphics.fillRect(0, 0, SIZE, SIZE);
            int x = (source.getWidth() - side) / 2, y = (source.getHeight() - side) / 2;
            graphics.drawImage(source, 0, 0, SIZE, SIZE, x, y, x + side, y + side, null);
        } finally { graphics.dispose(); }
        var writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        var output = new ByteArrayOutputStream();
        try (var stream = ImageIO.createImageOutputStream(output)) {
            writer.setOutput(stream);
            var params = writer.getDefaultWriteParam();
            params.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            params.setCompressionQuality(0.88f);
            writer.write(null, new IIOImage(target, null, null), params);
        } finally { writer.dispose(); }
        return output.toByteArray();
    }

    private static ResponseStatusException invalid(String message) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, message); }
}
