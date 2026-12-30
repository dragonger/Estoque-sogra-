package br.com.meuestoque.app;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class DitadoTextoTest {
    private final DitadoTexto d = new DitadoTexto();

    @Test public void finalSemSegmentosFica() { // aparelho que ignora a sessao segmentada: antes o texto sumia
        d.novaSessao(); d.parcial("vendi 2"); d.parcial("vendi 2 batons"); d.resultado("vendi 2 batons");
        assertEquals("vendi 2 batons", d.texto());
        d.novaSessao();
        assertEquals("vendi 2 batons", d.texto());
    }
    @Test public void finalVazioNaoApaga() {
        d.novaSessao(); d.parcial("quebrou um perfume"); d.resultado("");
        assertEquals("quebrou um perfume", d.texto());
        d.resultado(null); d.fim();
        assertEquals("quebrou um perfume", d.texto());
    }
    @Test public void silencioOuFimDaSessaoNaoApaga() {
        d.novaSessao(); d.parcial("vendi um anel"); d.fim();
        assertEquals("vendi um anel", d.texto());
        d.novaSessao(); d.parcial("para a Maria");
        assertEquals("vendi um anel para a Maria", d.texto());
    }
    @Test public void segmentosNaoRepetem() {
        d.novaSessao(); d.parcial("vendi 2"); d.segmento("vendi 2 batons"); d.parcial("e um"); d.segmento("e um colar");
        d.resultado("vendi 2 batons e um colar"); d.fim();
        assertEquals("vendi 2 batons e um colar", d.texto());
    }
    @Test public void sobraDepoisDoSegmentoFica() {
        d.novaSessao(); d.segmento("vendi 2 batons"); d.parcial("para a Rosa"); d.fim();
        assertEquals("vendi 2 batons para a Rosa", d.texto());
    }
    @Test public void parcialVaziaNaoApagaELimparZera() {
        d.novaSessao(); d.parcial("oi"); d.parcial(" "); d.parcial(null);
        assertEquals("oi", d.texto());
        d.limpar();
        assertEquals("", d.texto());
    }
}
