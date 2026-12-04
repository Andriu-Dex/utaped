package ec.edu.uta.utaped.documents;

import static ec.edu.uta.utaped.documents.ArtifactModels.*;
import java.awt.Color;
import java.io.*;
import java.util.*;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.cos.*;
import org.apache.pdfbox.pdfparser.PDFStreamParser;
import org.apache.pdfbox.pdfwriter.ContentStreamWriter;
import org.apache.pdfbox.pdmodel.common.PDStream;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.pdmodel.interactive.documentnavigation.destination.PDNamedDestination;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.pdfbox.text.TextPosition;
import org.docx4j.Docx4J;
import org.docx4j.fonts.IdentityPlusMapper;
import org.docx4j.fonts.PhysicalFonts;
import org.docx4j.openpackaging.packages.WordprocessingMLPackage;
import org.springframework.stereotype.Component;

@Component
public class T1PdfEngine {
    @org.springframework.beans.factory.annotation.Autowired private EventTemplate events;
    private final T1Template template;private final T2Template reports;private final T3Template executions;private final StoredFiles files;
    public T1PdfEngine(T1Template template,T2Template reports,T3Template executions,StoredFiles files) { this.template=template;this.reports=reports;this.executions=executions;this.files=files; }
    public String version(String type) { return switch(type) { case "T2" -> reports.version();case "T3" -> executions.version();default -> template.version(); }; }
    public String version(Snapshot snapshot) { return snapshot.eventData()==null?version(snapshot.plan().documentType()):events.version(snapshot.plan().documentType()); }
    private byte[] export(byte[] docx) throws Exception {
        var pkg=WordprocessingMLPackage.load(new ByteArrayInputStream(docx));
        var mapper=new IdentityPlusMapper();var sans=PhysicalFonts.get("Liberation Sans");if(sans==null) sans=PhysicalFonts.get("DejaVu Sans");
        if(sans!=null) mapper.put("Helvetica",sans);pkg.setFontMapper(mapper);
        var out=new ByteArrayOutputStream();Docx4J.toPDF(pkg,out);return out.toByteArray();
    }
    private static int sectionPage(PDDocument pdf,String section) throws IOException {
        var destination=pdf.getDocumentCatalog().findNamedDestinationPage(new PDNamedDestination(T1Template.anchor(section)));
        if(destination!=null && destination.getPage()!=null) return pdf.getPages().indexOf(destination.getPage());
        // Fallback for converters which expose bookmark destinations as direct links only.
        var stripper=new PDFTextStripper();int found=-1;
        for(int i=0;i<pdf.getNumberOfPages();i++) {
            stripper.setStartPage(i+1);stripper.setEndPage(i+1);String text=stripper.getText(pdf);
            String heading="(?m)^\\s*(?:\\d+[.\\s]*)?"+Arrays.stream(section.split(" ")).map(java.util.regex.Pattern::quote).collect(java.util.stream.Collectors.joining("\\s+"))+"\\s*$";
            if(java.util.regex.Pattern.compile(heading).matcher(text).find()) found=i;
        }
        if(found<0) throw new IOException("No se encontró la sección generada: "+section);return found;
    }
    public Map<String,Integer> contentSections(byte[] bytes) { return contentSections(bytes,false); }
    public Map<String,Integer> contentSections(byte[] bytes,boolean event) { return contentSections(bytes,event,false); }
    public Map<String,Integer> contentSections(byte[] bytes,boolean event,boolean report) {
        try(var pdf=Loader.loadPDF(bytes)) {
            var sections=new LinkedHashMap<String,Integer>();
            sections.put("COVER",0);
            sections.put("JUSTIFICATION",sectionPage(pdf,event&&report?"DATOS INFORMATIVOS DEL EVENTO":"JUSTIFICACIÓN"));
            sections.put("OBJECTIVE",sectionPage(pdf,event&&report?"CONCLUSIONES Y/O RECOMENDACIONES":"OBJETIVO"));
            sections.put("MATRIX",sectionPage(pdf,event?"DESARROLLO DEL EVENTO":"MATRIZ DE ACTIVIDADES"));
            sections.put("ANNEXES",sectionPage(pdf,"ANEXOS"));
            sections.put("SIGNATURES",sectionPage(pdf,"FIRMAS DE RESPONSABILIDAD"));
            return Collections.unmodifiableMap(sections);
        } catch(IOException error) { throw new IllegalStateException("No se localizaron las secciones del borrador.",error); }
    }
    // Reports have no justification/objective; their preview anchors map onto the report's own headings.
    public Map<String,Integer> reportSections(byte[] bytes,String justification,String objective,String matrix) {
        try(var pdf=Loader.loadPDF(bytes)) {
            var sections=new LinkedHashMap<String,Integer>();
            sections.put("COVER",0);
            sections.put("JUSTIFICATION",sectionPage(pdf,justification));
            sections.put("OBJECTIVE",sectionPage(pdf,objective));
            sections.put("MATRIX",sectionPage(pdf,matrix));
            sections.put("ANNEXES",sectionPage(pdf,"ANEXOS"));
            sections.put("SIGNATURES",sectionPage(pdf,"FIRMAS DE RESPONSABILIDAD"));
            return Collections.unmodifiableMap(sections);
        } catch(IOException error) { throw new IllegalStateException("No se localizaron las secciones del borrador.",error); }
    }
    public Generated generate(Snapshot snapshot) {
        try {
            var markers=CompositionMarkers.forSnapshot(snapshot);
            Map<String,Integer> numbers=new LinkedHashMap<>();byte[] nativeBytes=null;
            var sections=snapshot.execution()!=null?new ArrayList<>(executions.sections(snapshot)):snapshot.report()!=null?new ArrayList<>(reports.sections(snapshot)):new ArrayList<>(List.of("JUSTIFICACIÓN","OBJETIVO","MATRIZ DE ACTIVIDADES"));
            if(snapshot.report()==null&&snapshot.execution()==null) { sections.add("ANEXOS");sections.addAll(List.of("FIRMAS DE RESPONSABILIDAD","CONTROL DE HISTORIAL DE CAMBIOS")); }
            sections=snapshot.eventData()!=null?new ArrayList<>(events.sections(snapshot)):new ArrayList<>(StructuredSections.sections(snapshot,sections));
            if(snapshot.eventData()==null&&snapshot.execution()==null&&snapshot.report()==null) sections.addAll(List.of("ÍNDICE DE CONTENIDO","ÍNDICE DE TABLAS"));
            int insertedPages=snapshot.attachments().stream().mapToInt(AttachmentModels.Attachment::pageCount).sum();
            boolean stable=false;
            for(int attempt=0;attempt<4;attempt++) {
                nativeBytes=export(snapshot.eventData()!=null?events.compose(snapshot,numbers,markers):snapshot.execution()!=null?executions.compose(snapshot,numbers,markers):snapshot.report()!=null?reports.compose(snapshot,numbers,markers):template.compose(snapshot,numbers,markers));var actual=new LinkedHashMap<String,Integer>();
                try(var nativePdf=Loader.loadPDF(nativeBytes)) {
                    int insertion=sectionPage(nativePdf,"FIRMAS DE RESPONSABILIDAD");
                    for(String section:sections) { int page=sectionPage(nativePdf,section);actual.put(section,page+1+(page>=insertion?insertedPages:0)); }
                }
                if(numbers.equals(actual)) { stable=true;break; }numbers=actual;
            }
            if(!stable) throw new IOException("La paginación no se estabilizó.");
            try(var nativePdf=Loader.loadPDF(nativeBytes);var composed=new PDDocument()) {
                int insertion=sectionPage(nativePdf,"FIRMAS DE RESPONSABILIDAD");
                var sources=new ArrayList<PDDocument>();var pages=new ArrayList<Page>();
                try {
                    for(int i=0;i<nativePdf.getNumberOfPages();i++) {
                        if(i==insertion) for(var attachment:snapshot.attachments()) {
                            var source=Loader.loadPDF(files.read(attachment.fileId()));sources.add(source);
                            for(int p=0;p<source.getNumberOfPages();p++) {
                                var page=p==0&&imageAnnex(attachment)?imageAnnexPage(composed,attachment):composed.importPage(source.getPage(p));
                                pages.add(metadata(page,pages.size(),"ANNEX",attachment.id()));
                            }
                        }
                        var page=nativePdf.getPage(i);composed.importPage(page);pages.add(metadata(page,pages.size(),snapshot.plan().documentType(),null));
                    }
                    if(pages.size()>500) throw new IOException("El documento excede el límite de páginas generadas.");
                    int signaturePage=sectionPage(composed,"FIRMAS DE RESPONSABILIDAD");
                    var stripper=new PDFTextStripper();int namePage=-1;
                    for(int p=signaturePage;p<composed.getNumberOfPages();p++) {
                        stripper.setStartPage(p+1);stripper.setEndPage(p+1);
                        if(stripper.getText(composed).replaceAll("\\s+","").contains(snapshot.plan().teacherName().replaceAll("\\s+",""))) { namePage=p;break; }
                    }
                    if(namePage<0) throw new IOException("No se encontró la fila del elaborador.");
                    var location=signatureBounds(composed,namePage,"",markers);
                    var slots=new ArrayList<SignatureSlot>();
                    slots.add(new SignatureSlot("DOCENTE","ELABORADO_POR","Elaborado por",snapshot.plan().teacherId(),namePage,namePage+1,location));
                    for(int authorIndex=1;authorIndex<snapshot.resolvedAuthors().size();authorIndex++) {
                        var author=snapshot.resolvedAuthors().get(authorIndex);String suffix="A"+authorIndex;int found=-1;
                        for(int p=signaturePage;p<composed.getNumberOfPages();p++) { stripper.setStartPage(p+1);stripper.setEndPage(p+1);if(stripper.getText(composed).contains(markers.top(suffix))) { found=p;break; } }
                        if(found<0) throw new IOException("No se encontró la ubicación del coautor.");
                        slots.add(new SignatureSlot("DOCENTE","ELABORADO_POR","Elaborado por",author.id(),found,found+1,signatureBounds(composed,found,suffix,markers)));
                    }
                    if(snapshot.workflow()!=null) {
                        int slotNumber=1;
                        for(var stage:snapshot.workflow().stages()) if(stage.requiresSignature()) for(var person:stage.participants()) {
                            String marker=markers.top(String.valueOf(slotNumber));int found=-1;
                            for(int p=signaturePage;p<composed.getNumberOfPages();p++) {
                                stripper.setStartPage(p+1);stripper.setEndPage(p+1);
                                if(stripper.getText(composed).contains(marker)) { found=p;break; }
                            }
                            if(found<0) throw new IOException("No se encontró la ubicación de firma de la etapa.");
                            slots.add(new SignatureSlot("REVIEWER",DocumentWorkflowSnapshot.signatureAction(stage.action()),stage.label(),person.id(),found,found+1,signatureBounds(composed,found,String.valueOf(slotNumber),markers)));
                            slotNumber++;
                        }
                    }
                    rebindIndexLinks(nativePdf,composed,insertion,insertedPages);
                    stampPageNumbers(composed,pages,markers);
                    var out=new ByteArrayOutputStream();composed.save(out);
                    return new Generated(out.toByteArray(),List.copyOf(pages),List.copyOf(slots));
                } finally { for(var source:sources) source.close(); }
            }
        } catch(Exception e) { throw new IllegalStateException("No se pudo generar el documento T1.",e); }
    }
    private static void rebindIndexLinks(PDDocument original,PDDocument composed,int insertion,int insertedPages) throws IOException {
        for(int page=0;page<original.getNumberOfPages();page++) {
            int finalPage=page+(page>=insertion?insertedPages:0);
            for(var annotation:composed.getPage(finalPage).getAnnotations()) {
                if(!(annotation instanceof org.apache.pdfbox.pdmodel.interactive.annotation.PDAnnotationLink link))continue;
                org.apache.pdfbox.pdmodel.interactive.documentnavigation.destination.PDDestination destination=link.getDestination();
                var action=link.getAction();
                if(action instanceof org.apache.pdfbox.pdmodel.interactive.action.PDActionGoTo go) destination=go.getDestination();
                if(destination instanceof PDNamedDestination named)destination=original.getDocumentCatalog().findNamedDestinationPage(named);
                if(!(destination instanceof org.apache.pdfbox.pdmodel.interactive.documentnavigation.destination.PDPageDestination target))continue;
                int index=target.getPage()==null?target.getPageNumber():original.getPages().indexOf(target.getPage());
                if(index<0||index>=original.getNumberOfPages())continue;
                target.setPage(composed.getPage(index+(index>=insertion?insertedPages:0)));
                if(action instanceof org.apache.pdfbox.pdmodel.interactive.action.PDActionGoTo go)go.setDestination(target);else link.setDestination(target);
            }
        }
    }
    private static boolean imageAnnex(AttachmentModels.Attachment attachment) { return attachment.originalFileId()!=null && attachment.originalMediaType()!=null && attachment.originalMediaType().startsWith("image/"); }
    // Uploaded PDFs are inserted untouched (they may be externally signed). An image annex has no source page of its own,
    // so its page is composed here: the "Anexo X. Title" heading with the original image directly below it.
    private PDPage imageAnnexPage(PDDocument composed,AttachmentModels.Attachment attachment) throws IOException {
        float width=PDRectangle.A4.getWidth(),height=PDRectangle.A4.getHeight(),margin=36,fontSize=12,leading=15;
        var page=new PDPage(PDRectangle.A4);composed.addPage(page);
        var font=new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
        var lines=wrap(font,fontSize,winAnsi(font,attachment.label()+". "+attachment.title()),width-2*margin);
        float top=height-margin-fontSize,contentTop=top-leading*(lines.size()-1)-12,areaWidth=width-2*margin,areaHeight=contentTop-margin;
        try(var stream=new PDPageContentStream(composed,page)) {
            stream.setNonStrokingColor(Color.BLACK);stream.beginText();stream.setFont(font,fontSize);stream.setLeading(leading);stream.newLineAtOffset(margin,top);
            for(int i=0;i<lines.size();i++) { if(i>0) stream.newLine();stream.showText(lines.get(i)); }
            stream.endText();
            var image=PDImageXObject.createFromByteArray(composed,files.read(attachment.originalFileId()),attachment.originalName());
            float scale=Math.min(areaWidth/image.getWidth(),areaHeight/image.getHeight()),drawnWidth=image.getWidth()*scale,drawnHeight=image.getHeight()*scale;
            stream.drawImage(image,(width-drawnWidth)/2,contentTop-drawnHeight,drawnWidth,drawnHeight);
        }
        return page;
    }
    private static String winAnsi(PDType1Font font,String text) {
        var result=new StringBuilder();
        text.codePoints().forEach(c->{ String value=new String(Character.toChars(c));try { font.encode(value);result.append(value); } catch(IOException|IllegalArgumentException e) { result.append('?'); } });
        return result.toString();
    }
    private static List<String> wrap(PDType1Font font,float size,String text,float width) throws IOException {
        var lines=new ArrayList<String>();var line=new StringBuilder();
        for(var word:text.trim().split("\\s+")) {
            String candidate=line.isEmpty()?word:line+" "+word;
            if(!line.isEmpty() && font.getStringWidth(candidate)*size/1000f>width) { lines.add(line.toString());line=new StringBuilder(word); } else line=new StringBuilder(candidate);
        }
        if(!line.isEmpty()) lines.add(line.toString());
        return lines.isEmpty()?List.of(""):lines;
    }
    private static Page metadata(PDPage page,int index,String kind,UUID attachmentId) { return new Page(index,index+1,page.getMediaBox().getWidth(),page.getMediaBox().getHeight(),kind,attachmentId); }
    private static class SignatureMarkers extends PDFTextStripper {
        TextPosition top,bottom,last;
        final String suffix;
        final CompositionMarkers markers;
        SignatureMarkers(String suffix,CompositionMarkers markers) throws IOException { this.suffix=suffix;this.markers=markers; }
        @Override protected void writeString(String text,List<TextPosition> positions) {
            text=positions.stream().map(TextPosition::getUnicode).collect(java.util.stream.Collectors.joining());
            int first=text.indexOf(markers.top(suffix)),end=text.indexOf(markers.bottom(suffix));
            if(first>=0) top=positions.get(first);
            if(end>=0) { bottom=positions.get(end);last=positions.get(Math.min(end+markers.bottom(suffix).length()-1,positions.size()-1)); }
        }
    }
    private static Bounds signatureBounds(PDDocument pdf,int index,String suffix,CompositionMarkers markers) throws IOException {
        var marker=new SignatureMarkers(suffix,markers);marker.setStartPage(index+1);marker.setEndPage(index+1);marker.getText(pdf);
        if(marker.top==null || marker.bottom==null) throw new IOException("Signature bounds not found.");
        float x=marker.top.getXDirAdj(),y=pdf.getPage(index).getMediaBox().getHeight()-marker.bottom.getYDirAdj();
        float width=marker.last.getXDirAdj()+marker.last.getWidthDirAdj()-x,height=marker.bottom.getYDirAdj()-marker.top.getYDirAdj();
        if(width<60 || height<30) throw new IOException("Signature bounds too small.");
        return new Bounds(x+1,y+1,width-2,height-2);
    }
    private static class NumberMarker extends PDFTextStripper {
        final List<TextPosition> positions=new ArrayList<>();
        final CompositionMarkers markers;
        NumberMarker(CompositionMarkers markers) throws IOException { this.markers=markers; }
        @Override protected void writeString(String text,List<TextPosition> positions) throws IOException {
            text=positions.stream().map(TextPosition::getUnicode).collect(java.util.stream.Collectors.joining());
            for(int start=text.indexOf(markers.page());start>=0;start=text.indexOf(markers.page(),start+markers.page().length())) {
                // Signature commands contain the same composition context, but are not page counters.
                String prefix=text.substring(0,start);
                if(prefix.endsWith("@@SIGTOP")||prefix.endsWith("@@SIGBOTTOM")) continue;
                this.positions.addAll(positions.subList(start,Math.min(start+markers.page().length(),positions.size())));
            }
        }
    }
    private static void stampPageNumbers(PDDocument pdf,List<Page> pages,CompositionMarkers markers) throws IOException {
        for(int i=0;i<pdf.getNumberOfPages();i++) {
            // Imported annex/evidence pages are source documents, not template commands.
            // Their text (even marker-like literals), numbering and content streams stay intact.
            if(pages.get(i).attachmentId()!=null) continue;
            var marker=new NumberMarker(markers);marker.setStartPage(i+1);marker.setEndPage(i+1);marker.getText(pdf);
            // Remove composition markers on every page, including pages without a page-number marker.
            var page=pdf.getPage(i);var parser=new PDFStreamParser(page);var tokens=parser.parse();parser.close();
            for(var token:tokens) {
                if(token instanceof COSString value) clearMarker(value,markers);
                if(token instanceof COSArray values) for(var value:values) if(value instanceof COSString string) clearMarker(string,markers);
            }
            var rewritten=new PDStream(pdf);try(var output=rewritten.createOutputStream(COSName.FLATE_DECODE)) { new ContentStreamWriter(output).writeTokens(tokens); }page.setContents(rewritten);
            if(marker.positions.isEmpty()) continue;
            var first=marker.positions.getFirst();var last=marker.positions.getLast();
            var font=new PDType1Font(Standard14Fonts.FontName.HELVETICA);float size=Math.max(8,first.getFontSizeInPt());String number=String.valueOf(i+1);
            // T1's source field is centered; T2/T3 explicitly align it right.
            // The visible number follows that anchor, never the random token's left edge.
            float right=last.getXDirAdj()+last.getWidthDirAdj(),numberWidth=font.getStringWidth(number)*size/1000f;
            float x=pages.get(i).kind().equals("T1")?(first.getXDirAdj()+right-numberWidth)/2:right-numberWidth,y=page.getMediaBox().getHeight()-first.getYDirAdj();
            try(var stream=new PDPageContentStream(pdf,page,PDPageContentStream.AppendMode.APPEND,true,true)) {
                stream.setNonStrokingColor(Color.BLACK);stream.beginText();stream.setFont(font,size);stream.newLineAtOffset(x,y);stream.showText(number);stream.endText();
            }
        }
    }
    private static void clearMarker(COSString value,CompositionMarkers markers) {
        byte[] bytes=value.getBytes();String text=new String(bytes,java.nio.charset.StandardCharsets.ISO_8859_1);
        if(text.contains(markers.page())) value.setValue(markers.clear(text).getBytes(java.nio.charset.StandardCharsets.ISO_8859_1));
    }
}
