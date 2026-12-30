package br.com.meuestoque.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.util.Arrays;
import java.util.Collections;
import org.junit.Test;

public class PedidosLogicaTest {
    private static PedidosLogica.Pedido p(long seq, String nome, String estado) {
        return new PedidosLogica.Pedido(seq, nome, estado);
    }

    @Test
    public void umPedidoUsaOPrimeiroNome() {
        PedidosLogica.Novidade n = PedidosLogica.decidir(Collections.singletonList(p(7, "  Rosa da Silva", "novo")), 6, 0);
        assertEquals("Rosa fez um pedido.", n.texto);
        assertEquals(7, n.maiorSeq);
    }

    @Test
    public void variosPedidosContamSoOsNovosDepoisDoCursor() {
        PedidosLogica.Novidade n = PedidosLogica.decidir(Arrays.asList(
            p(3, "Ana", "novo"), p(4, "Bia", "novo"), p(6, "Lia", "novo"), p(5, "Eva", "novo"), p(9, "Ivo", "cancelado")), 3, 0);
        assertEquals("Você tem 3 pedidos esperando.", n.texto);
        assertEquals(6, n.maiorSeq);
    }

    @Test
    public void semNovidadeNaoAvisa() {
        assertNull(PedidosLogica.decidir(Collections.<PedidosLogica.Pedido>emptyList(), 0, 0));
        assertNull(PedidosLogica.decidir(Arrays.asList(p(1, "Ana", "novo"), p(2, "Bia", "aprovado")), 1, 0));
    }

    @Test
    public void segundoPedidoSomaComOQueJaFoiAvisado() {
        PedidosLogica.Novidade n = PedidosLogica.decidir(Arrays.asList(p(5, "Rosa", "novo"), p(6, "Ana", "novo")), 4, 5);
        assertEquals("Você tem 2 pedidos esperando.", n.texto);
        assertEquals(6, n.maiorSeq);
    }

    @Test
    public void naoRepeteQuandoNadaPassouDoAvisado() {
        assertNull(PedidosLogica.decidir(Arrays.asList(p(5, "Rosa", "novo"), p(6, "Ana", "novo")), 4, 6));
        assertNull(PedidosLogica.decidir(Arrays.asList(p(5, "Rosa", "novo"), p(7, "Ana", "cancelado")), 4, 5));
    }

    @Test
    public void cursorDaMesmaLojaNaoVoltaAtras() {
        assertEquals(9, PedidosLogica.cursorAGuardar(true, 9, 0));
        assertEquals(12, PedidosLogica.cursorAGuardar(true, 9, 12));
        assertEquals(0, PedidosLogica.cursorAGuardar(false, 9, 0));
    }

    @Test
    public void nomeVazioOuEstranho() {
        assertEquals("Chegou um pedido.", PedidosLogica.decidir(Collections.singletonList(p(1, "   ", "novo")), 0, 0).texto);
        assertEquals("", PedidosLogica.primeiroNome(null));
        assertEquals("Rosa", PedidosLogica.primeiroNome("\u202eRo\u0007sa\nMaria"));
        assertEquals(30, PedidosLogica.primeiroNome("abcdefghijklmnopqrstuvwxyzabcdefghij").length());
    }

    @Test
    public void soAceitaLojaComHttpsESemCaractereEstranho() {
        assertTrue(PedidosLogica.lojaValida("https://loja.exemplo", "joana-a1b2c3", "abc_DEF-123"));
        assertFalse(PedidosLogica.lojaValida("http://loja.exemplo", "joana", "abc"));
        assertFalse(PedidosLogica.lojaValida("https://loja.exemplo", "joana", "abc\r\nX: 1"));
        assertFalse(PedidosLogica.lojaValida("https://loja.exemplo", "jo ana", "abc"));
        assertFalse(PedidosLogica.lojaValida("https://loja.exemplo", "joana", ""));
        assertFalse(PedidosLogica.lojaValida(null, null, null));
    }
}
