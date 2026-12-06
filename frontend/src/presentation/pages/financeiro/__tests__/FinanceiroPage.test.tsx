import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { Provedores } from '@/app/providers';
import { rotas } from '@/app/rotas';
import { criarCasaMaisMemoria } from '@/infrastructure/casamais/memoria';
import { montarContainer } from '@/infrastructure/di/container';
import { criarFinanceiroMemoria } from '@/infrastructure/financeiro/memoria';
import { criarLocacaoMemoria } from '@/infrastructure/locacao/memoria';

const abrir = () => {
  const router = createMemoryRouter(rotas, { initialEntries: ['/financeiro'] });
  render(
    <Provedores container={montarContainer(criarCasaMaisMemoria(), criarLocacaoMemoria(), criarFinanceiroMemoria())}>
      <RouterProvider router={router} />
    </Provedores>,
  );
};

describe('Financeiro (equipe)', () => {
  it('abre na Elora AI com a fila do dia: cobrança vencida e repasse', async () => {
    abrir();
    expect(await screen.findByRole('heading', { level: 1, name: 'Financeiro' })).toBeInTheDocument();
    const ia = await screen.findByRole('heading', { name: /Elora AI · o que fazer agora/ });
    const painel = ia.closest('section')!;
    expect(
      within(painel).getByText(/Cobrar Componentes Mantiqueira S\.A\.: \d+ dia\(s\) de atraso/),
    ).toBeInTheDocument();
    expect(within(painel).getAllByRole('link', { name: /Cobrar pelo WhatsApp/ })[0]).toHaveAttribute(
      'href',
      expect.stringContaining('wa.me/5512993330002'),
    );
  });

  it('registra o recebimento e a cobrança passa a "Recebida"', async () => {
    const u = userEvent.setup();
    abrir();
    await u.click(await screen.findByRole('button', { name: 'Cobrança e repasses' }));
    const tabela = (await screen.findByRole('heading', { name: /Cobranças de/ })).closest('section')!;
    const antes = within(tabela).getAllByRole('button', { name: 'Registrar recebimento' }).length;
    await u.click(within(tabela).getAllByRole('button', { name: 'Registrar recebimento' })[0]!);
    await u.click(await screen.findByRole('button', { name: 'Registrar' }));
    expect(await screen.findByText(/Recebimento registrado/)).toBeInTheDocument();
    expect(within(tabela).queryAllByRole('button', { name: 'Registrar recebimento' }).length).toBe(antes - 1);
  });

  it('retém a participação de corretor sem CRECI ativo', async () => {
    const u = userEvent.setup();
    abrir();
    await u.click(await screen.findByRole('button', { name: 'Comissões' }));
    expect((await screen.findAllByText('Inscrição no CRECI não está ativa.')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Retida').length).toBeGreaterThan(0);
  });

  it('calcula CBS/IBS de um aluguel residencial de R$ 3.000 em 2033', async () => {
    const u = userEvent.setup();
    abrir();
    await u.click(await screen.findByRole('button', { name: 'Reforma tributária' }));
    await u.selectOptions(await screen.findByLabelText('Operação'), 'alugRes');
    await u.type(screen.getByLabelText('Valor (R$)'), '3000');
    await u.selectOptions(screen.getByLabelText('Ano'), '2033');
    await u.click(screen.getByRole('button', { name: 'Calcular' }));
    expect(await screen.findByText(/194,40/)).toBeInTheDocument();
    expect(screen.getByText('Vale Patrimonial Ltda.')).toBeInTheDocument();
  });
});
