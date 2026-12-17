
const chavesBackup = [
    "pessoas",
    "compras",
    "pagamentos"
];

const botaoExportar = document.getElementById("exportarBackup");
const botaoImportar = document.getElementById("abrirImportacao");
const arquivoBackup = document.getElementById("arquivoBackup");
const mensagemBackup = document.getElementById("mensagemBackup");

function baixarArquivo(conteudo, nome, tipo) {
    const arquivo = new Blob([conteudo], { type: tipo });
    const endereco = URL.createObjectURL(arquivo);
    const link = document.createElement("a");

    link.href = endereco;
    link.download = nome;
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(endereco), 1000);
}

// BAIXAR BACKUP E FATURAS
botaoExportar.addEventListener("click", () => {
    const dados = {};

    chavesBackup.forEach(chave => {
        dados[chave] = localStorage.getItem(chave) || "[]";
    });

    const backup = {
        aplicativo: "Meu Controle",
        versao: 2,
        data: new Date().toISOString(),
        dados
    };

    // Primeiro arquivo: backup dos dados
    baixarArquivo(
        JSON.stringify(backup, null, 2),
        "backup-meu-controle.json",
        "application/json"
    );

    // Segundo arquivo: faturas com nomes e valores
    const relatorio = gerarRelatorioHTML();

    baixarArquivo(
        relatorio,
        "fatura-meu-controle.html",
        "text/html;charset=utf-8"
    );

    mensagemBackup.textContent =
        "Backup e faturas baixados com sucesso! 💜";
});

// ABRIR SELEÇÃO DE BACKUP
botaoImportar.addEventListener("click", () => {
    arquivoBackup.click();
});

// RESTAURAR BACKUP
arquivoBackup.addEventListener("change", async () => {
    const arquivo = arquivoBackup.files[0];

    if (!arquivo) return;

    try {
        const texto = await arquivo.text();
        const backup = JSON.parse(texto);

        if (
            backup.aplicativo !== "Meu Controle" ||
            !backup.dados ||
            typeof backup.dados !== "object"
        ) {
            throw new Error("Arquivo inválido.");
        }

        const dados = backup.dados;

        for (const chave of chavesBackup) {
            if (
                typeof dados[chave] !== "string" ||
                !Array.isArray(JSON.parse(dados[chave]))
            ) {
                throw new Error("Dados incompletos ou inválidos.");
            }
        }

        const confirmar = confirm(
            "Restaurar esse backup substituirá os dados atuais deste aparelho. Deseja continuar?"
        );

        if (!confirmar) return;

        // Restaurar os dados
        chavesBackup.forEach(chave => {
            localStorage.setItem(chave, dados[chave]);
        });

        mensagemBackup.textContent =
            "Backup restaurado! Atualizando o aplicativo... 💜";

        setTimeout(() => {
            location.reload();
        }, 1000);

    } catch (erro) {
        mensagemBackup.textContent =
            "Não foi possível restaurar. Confira se selecionou o backup correto.";
    } finally {
        arquivoBackup.value = "";
    }
});
