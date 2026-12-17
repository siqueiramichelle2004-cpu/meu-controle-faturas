
let pessoas = JSON.parse(localStorage.getItem("pessoas")) || [];
let compras = JSON.parse(localStorage.getItem("compras")) || [];
let pagamentos = JSON.parse(localStorage.getItem("pagamentos")) || [];

const FECHAMENTO = 6;
const TAXA_MENSAL = 10;

// SALVAR DADOS
function salvar() {
    localStorage.setItem("pessoas", JSON.stringify(pessoas));
    localStorage.setItem("compras", JSON.stringify(compras));
    localStorage.setItem("pagamentos", JSON.stringify(pagamentos));
    atualizarTela();
}

// FORMATAR DINHEIRO
function moeda(valor) {
    return Number(valor).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

// IDENTIFICAR MÊS
function chaveMes(data) {
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;
}

function proximoMes(chave, quantidade = 1) {
    const [ano, mes] = chave.split("-").map(Number);
    return chaveMes(new Date(ano, mes - 1 + quantidade, 1));
}

function nomeMes(chave) {
    const [ano, mes] = chave.split("-").map(Number);

    return new Date(ano, mes - 1, 1).toLocaleDateString("pt-BR", {
        month: "long",
        year: "numeric"
    });
}

// PRÓXIMO MÊS DE PAGAMENTO
// O mês mostrado é o mês em que a fatura deverá ser paga.
function mesFaturaAtual() {
    return proximoMes(chaveMes(new Date()));
}

// DESCOBRIR EM QUAL FATURA ENTRA A COMPRA
function primeiroMesCobranca(dataCompra) {
    const [ano, mes, dia] = dataCompra.split("-").map(Number);
    const data = new Date(ano, mes - 1, 1);

    if (dia >= FECHAMENTO) {
        data.setMonth(data.getMonth() + 1);
    }

    return chaveMes(data);
}

// GERAR PARCELAS
function parcelasDaCompra(compra) {
    const quantidade = Number(compra.parcelas);
    const valorTotal = Math.round(Number(compra.valor) * 100);
    const valorBase = Math.floor(valorTotal / quantidade);
    const sobra = valorTotal - valorBase * quantidade;
    const primeiroMes = primeiroMesCobranca(compra.dataCompra);

    const resultado = [];

    for (let i = 0; i < quantidade; i++) {
        const valorCentavos = valorBase +
            (i === quantidade - 1 ? sobra : 0);

        resultado.push({
            // O pagamento acontece no mês seguinte à fatura.
            mes: proximoMes(primeiroMes, i + 1),
            valor: valorCentavos / 100,
            numero: i + 1
        });
    }

    return resultado;
}

// CALCULAR FATURAS POR MÊS E PARTICIPANTE
function calcularFaturas() {
    const faturas = {};

    compras.forEach(compra => {
        if (!compra.dataCompra) return;

        parcelasDaCompra(compra).forEach(parcela => {
            if (!faturas[parcela.mes]) {
                faturas[parcela.mes] = {};
            }

            if (!faturas[parcela.mes][compra.pessoaId]) {
                faturas[parcela.mes][compra.pessoaId] = 0;
            }

            faturas[parcela.mes][compra.pessoaId] += parcela.valor;
        });
    });

    Object.keys(faturas).forEach(mes => {
        Object.keys(faturas[mes]).forEach(id => {
            faturas[mes][id] =
                Math.round(faturas[mes][id] * 100) / 100;
        });
    });

    return faturas;
}

// SOMAR PAGAMENTOS
function valorRecebido(id, mes) {
    return pagamentos
        .filter(p =>
            Number(p.pessoaId) === Number(id) &&
            p.mes === mes
        )
        .reduce((total, p) => total + Number(p.valor), 0);
}

// CALCULAR DETALHES DE UMA FATURA
function detalhesFatura(mes) {
    const faturas = calcularFaturas();
    const participantes = faturas[mes] || {};

    const detalhes = Object.entries(participantes).map(([id, valor]) => {
        const pessoa = pessoas.find(
            p => Number(p.id) === Number(id)
        );

        const taxa = TAXA_MENSAL;
        const recebido = valorRecebido(id, mes);
        const devido = valor + taxa;
        const falta = Math.max(0, devido - recebido);

        return {
            id,
            nome: pessoa ? pessoa.nome : "Pessoa removida",
            compras: valor,
            taxa,
            devido,
            recebido,
            falta
        };
    });

    return detalhes;
}

// ATUALIZAR SELETORES
function atualizarSeletores() {
    ["pessoaCompra", "pessoaPagamento"].forEach(id => {
        const seletor = document.getElementById(id);
        if (!seletor) return;

        const valorAtual = seletor.value;

        seletor.innerHTML =
            '<option value="">Selecione uma pessoa</option>';

        pessoas.forEach(pessoa => {
            const opcao = document.createElement("option");
            opcao.value = pessoa.id;
            opcao.textContent = pessoa.nome;
            seletor.appendChild(opcao);
        });

        seletor.value = valorAtual;
    });
}

// PROTEGER TEXTOS
function escapar(texto) {
    return String(texto).replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caractere]);
}

// MOSTRAR PESSOAS
function mostrarPessoas() {
    const lista = document.getElementById("listaPessoas");
    if (!lista) return;

    if (!pessoas.length) {
        lista.innerHTML = "Nenhum participante cadastrado.";
        return;
    }

    lista.innerHTML = pessoas.map(pessoa => `
        <div class="item">
            <strong>${escapar(pessoa.nome)}</strong>
            <button type="button" onclick="excluirPessoa(${pessoa.id})">
                Excluir
            </button>
        </div>
    `).join("");
}

// MOSTRAR COMPRAS
function mostrarCompras() {
    const lista = document.getElementById("listaCompras");
    if (!lista) return;

    if (!compras.length) {
        lista.innerHTML = "Nenhuma compra cadastrada.";
        return;
    }

    lista.innerHTML = compras.map(compra => {
        const pessoa = pessoas.find(
            p => Number(p.id) === Number(compra.pessoaId)
        );

        const primeiroMes = compra.dataCompra
            ? nomeMes(proximoMes(primeiroMesCobranca(compra.dataCompra)))
            : "Data não informada";

        return `
            <div class="item">
                <div>
                    <strong>${escapar(compra.descricao)}</strong>
                    <p>${pessoa ? escapar(pessoa.nome) : "Pessoa não encontrada"}</p>
                    <small>${moeda(compra.valor)} em ${compra.parcelas} parcela(s)</small>
                    <small>Primeiro pagamento: ${primeiroMes}</small>
                </div>

                <button type="button" onclick="excluirCompra(${compra.id})">
                    Excluir
                </button>
            </div>
        `;
    }).join("");
}

// MOSTRAR PRÓXIMAS FATURAS
function mostrarFaturas() {
    const lista = document.getElementById("listaFaturas");
    if (!lista) return;

    const faturas = calcularFaturas();
    const mesAtual = mesFaturaAtual();

    const meses = Object.keys(faturas)
        .filter(mes => mes >= mesAtual)
        .sort();

    if (!meses.length) {
        lista.innerHTML = "Cadastre compras para ver as previsões.";
        return;
    }

    lista.innerHTML = meses.map(mes => {
        const detalhes = detalhesFatura(mes);
        const total = detalhes.reduce((soma, p) => soma + p.devido, 0);
        const recebido = detalhes.reduce((soma, p) => soma + p.recebido, 0);
        const falta = detalhes.reduce((soma, p) => soma + p.falta, 0);

        return `
            <div class="fatura">
                <h3>${nomeMes(mes)}</h3>

                <div class="participantes-mes">
                    ${detalhes.map(p => `
                        <div class="item">
                            <div>
                                <strong>${escapar(p.nome)}</strong>
                                <p>Compras: ${moeda(p.compras)}</p>
                                <p>Taxa mensal: ${moeda(p.taxa)}</p>
                                <p>Total devido: ${moeda(p.devido)}</p>
                                <p>Já pagou: ${moeda(p.recebido)}</p>
                                <strong>Falta pagar: ${moeda(p.falta)}</strong>
                            </div>
                        </div>
                    `).join("")}
                </div>

                <p><strong>Total previsto: ${moeda(total)}</strong></p>
                <p>Já recebido: ${moeda(recebido)}</p>
                <p><strong>Falta receber: ${moeda(falta)}</strong></p>
            </div>
        `;
    }).join("");
}

// RESUMO PRINCIPAL
function mostrarResumo() {
    const mesAtual = mesFaturaAtual();
    const detalhes = detalhesFatura(mesAtual);

    const total = detalhes.reduce((soma, p) => soma + p.devido, 0);
    const recebido = detalhes.reduce((soma, p) => soma + p.recebido, 0);
    const falta = detalhes.reduce((soma, p) => soma + p.falta, 0);

    const totalFatura = document.getElementById("totalFatura");
    const totalRecebido = document.getElementById("totalRecebido");
    const totalPendente = document.getElementById("totalPendente");

    if (totalFatura) totalFatura.textContent = moeda(total);
    if (totalRecebido) totalRecebido.textContent = moeda(recebido);
    if (totalPendente) totalPendente.textContent = moeda(falta);

    const resumo = document.getElementById("resumoParticipantes");
    if (!resumo) return;

    if (!pessoas.length) {
        resumo.innerHTML = "Cadastre participantes para visualizar o resumo.";
        return;
    }

    resumo.innerHTML = `
        <h3>Fatura de ${nomeMes(mesAtual)}</h3>
        ${detalhes.map(p => `
            <div class="item">
                <div>
                    <strong>${escapar(p.nome)}</strong>
                    <p>Compras: ${moeda(p.compras)}</p>
                    <p>Taxa: ${moeda(p.taxa)}</p>
                    <p>Já pagou: ${moeda(p.recebido)}</p>
                    <strong>Em aberto: ${moeda(p.falta)}</strong>
                </div>
            </div>
        `).join("")}
    `;
}

// GERAR RELATÓRIO DE FATURAS PARA BAIXAR
function gerarRelatorioHTML() {
    const faturas = calcularFaturas();
    const mesAtual = mesFaturaAtual();

    const meses = Object.keys(faturas)
        .filter(mes => mes >= mesAtual)
        .sort();

    const conteudo = meses.length
        ? meses.map(mes => {
            const detalhes = detalhesFatura(mes);
            const total = detalhes.reduce((s, p) => s + p.devido, 0);
            const recebido = detalhes.reduce((s, p) => s + p.recebido, 0);
            const falta = detalhes.reduce((s, p) => s + p.falta, 0);

            return `
                <section class="fatura">
                    <h2>Fatura de ${escapar(nomeMes(mes))}</h2>

                    <table>
                        <thead>
                            <tr>
                                <th>Participante</th>
                                <th>Compras</th>
                                <th>Taxa</th>
                                <th>Total devido</th>
                                <th>Já pagou</th>
                                <th>Falta pagar</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${detalhes.map(p => `
                                <tr>
                                    <td>${escapar(p.nome)}</td>
                                    <td>${moeda(p.compras)}</td>
                                    <td>${moeda(p.taxa)}</td>
                                    <td>${moeda(p.devido)}</td>
                                    <td>${moeda(p.recebido)}</td>
                                    <td><strong>${moeda(p.falta)}</strong></td>
                                </tr>
                            `).join("")}
                        </tbody>
                    </table>

                    <div class="totais">
                        <p>Total previsto: <strong>${moeda(total)}</strong></p>
                        <p>Total recebido: <strong>${moeda(recebido)}</strong></p>
                        <p>Falta receber: <strong>${moeda(falta)}</strong></p>
                    </div>
                </section>
            `;
        }).join("")
        : "<p>Nenhuma fatura futura cadastrada.</p>";

    return `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Faturas - Meu Controle</title>
<style>
    body {
        font-family: Arial, sans-serif;
        color: #333;
        margin: 30px;
    }
    h1 { color: #79509a; }
    h2 {
        color: #79509a;
        border-bottom: 2px solid #e4d7ed;
        padding-bottom: 10px;
        text-transform: capitalize;
    }
    .fatura {
        margin: 30px 0;
        page-break-inside: avoid;
    }
    table {
        width: 100%;
        border-collapse: collapse;
        margin-top: 15px;
    }
    th, td {
        border: 1px solid #ddd;
        padding: 10px;
        text-align: left;
        font-size: 13px;
    }
    th {
        background: #f1eaf6;
        color: #51366b;
    }
    .totais {
        margin-top: 15px;
        background: #f8f5fa;
        padding: 12px;
    }
    .rodape {
        margin-top: 40px;
        color: #777;
        font-size: 12px;
    }
    @media print {
        body { margin: 10mm; }
        button { display: none; }
    }
</style>
</head>
<body>
    <h1>Meu Controle de Faturas 💜</h1>
    <p>Relatório de valores por participante</p>
    <p>Gerado em: ${new Date().toLocaleDateString("pt-BR")}</p>
    ${conteudo}
    <div class="rodape">Relatório gerado pelo Meu Controle de Faturas.</div>
</body>
</html>`;
}

// ATUALIZAR TELA
function atualizarTela() {
    atualizarSeletores();
    mostrarPessoas();
    mostrarCompras();
    mostrarFaturas();
    mostrarResumo();
}

// CADASTRAR PARTICIPANTE
document.getElementById("formPessoa").addEventListener("submit", evento => {
    evento.preventDefault();

    const campo = document.getElementById("nomePessoa");
    const nome = campo.value.trim();

    if (!nome) return;

    if (pessoas.some(p => p.nome.toLowerCase() === nome.toLowerCase())) {
        alert("Essa pessoa já está cadastrada.");
        return;
    }

    pessoas.push({ id: Date.now(), nome });

    campo.value = "";
    salvar();

    alert("Participante cadastrado!");
});

// EXCLUIR PARTICIPANTE
function excluirPessoa(id) {
    const temCompra = compras.some(
        c => Number(c.pessoaId) === Number(id)
    );

    if (temCompra) {
        alert("Essa pessoa possui compras. Exclua as compras primeiro.");
        return;
    }

    if (!confirm("Deseja excluir esta pessoa?")) return;

    pessoas = pessoas.filter(p => Number(p.id) !== Number(id));
    salvar();
}

// CADASTRAR COMPRA
document.getElementById("formCompra").addEventListener("submit", evento => {
    evento.preventDefault();

    const pessoaId = Number(document.getElementById("pessoaCompra").value);
    const descricao = document.getElementById("descricaoCompra").value.trim();
    const valor = Number(document.getElementById("valorCompra").value);
    const parcelas = Number(document.getElementById("parcelasCompra").value);
    const dataCompra = document.getElementById("dataCompra").value;

    if (!pessoas.some(p => Number(p.id) === pessoaId)) {
        alert("Cadastre e selecione uma pessoa primeiro.");
        return;
    }

    if (
        !descricao ||
        !Number.isFinite(valor) ||
        valor <= 0 ||
        !Number.isInteger(parcelas) ||
        parcelas < 1 ||
        parcelas > 12 ||
        !dataCompra
    ) {
        alert("Confira os dados da compra.");
        return;
    }

    compras.push({
        id: Date.now(),
        pessoaId,
        descricao,
        valor: Math.round(valor * 100) / 100,
        parcelas,
        dataCompra
    });

    salvar();
    evento.target.reset();

    alert("Compra salva! As parcelas foram calculadas automaticamente. 💜");
});

// EXCLUIR COMPRA
function excluirCompra(id) {
    if (!confirm("Deseja excluir esta compra?")) return;

    compras = compras.filter(c => Number(c.id) !== Number(id));
    salvar();
}

// REGISTRAR PAGAMENTO
document.getElementById("formPagamento").addEventListener("submit", evento => {
    evento.preventDefault();

    const pessoaId = Number(document.getElementById("pessoaPagamento").value);
    const mes = document.getElementById("mesPagamento").value;
    const valor = Number(document.getElementById("valorPagamento").value);

    if (
        !pessoas.some(p => Number(p.id) === pessoaId) ||
        !mes ||
        !Number.isFinite(valor) ||
        valor <= 0
    ) {
        alert("Confira os dados do pagamento.");
        return;
    }

    pagamentos.push({
        id: Date.now(),
        pessoaId,
        mes,
        valor: Math.round(valor * 100) / 100
    });

    salvar();
    evento.target.reset();

    alert("Pagamento registrado com sucesso!");
});

// INICIAR
atualizarTela();
