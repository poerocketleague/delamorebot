require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  Partials,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionFlagsBits,
} = require("discord.js");

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
  partials: [Partials.Channel],
});

const CFG = {
  token: process.env.DISCORD_TOKEN,
  guildId: process.env.GUILD_ID,
  appsChannelId: process.env.APPS_CHANNEL_ID,
  logChannelId: process.env.LOG_CHANNEL_ID,
  familyRoleId: process.env.FAMILY_ROLE_ID,
  reviewerRoleId: process.env.REVIEWER_ROLE_ID,
  candidateRoleId: process.env.CANDIDATE_ROLE_ID,
};

const FAMILY_NAME = "Delamore x Ravemore";

const BRAND = {
  color: 0xbfa14a, // гос-стиль
  emoji: "🛡️",
  tag: "DELAMORE×RAVEMORE",
  thumbnailUrl: "https://i.imgur.com/8dTUBRq.jpeg",
  imageUrl: null, // можно поставить баннер 16:9
};

const CALL_DM_TEXT =
  "Ваша заявка в DELAMORExRAVEMORE поступила на рассмотрение, ожидайте связи от Рекрутёра сообщества";

// Связка messageId заявки -> userId автора (на время работы процесса)
const applicationAuthorByMessageId = new Map();

function isReviewer(member) {
  if (!member) return false;
  return (
    member.roles?.cache?.has(CFG.reviewerRoleId) ||
    member.permissions?.has(PermissionFlagsBits.Administrator)
  );
}

function safeShort(str, max = 1024) {
  if (!str) return "—";
  const s = String(str).trim();
  return s.length > max ? s.slice(0, max - 3) + "..." : s;
}

// чтобы процесс не падал из-за редких ошибок
process.on("unhandledRejection", (err) => console.error("UnhandledRejection:", err));
process.on("uncaughtException", (err) => console.error("UncaughtException:", err));

client.once("clientReady", async () => {
  console.log(`Logged in as ${client.user.tag}`);

  const guild = await client.guilds.fetch(CFG.guildId);

  await guild.commands.set([
    { name: "setup", description: "Опубликовать кнопку подачи заявки" },
    { name: "reglament", description: "Опубликовать регламент (embed)" },
  ]);
});

client.on("interactionCreate", async (interaction) => {
  try {
    // =========================
    // /setup — фирменная кнопка
    // =========================
    if (interaction.isChatInputCommand() && interaction.commandName === "setup") {
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
        return interaction.reply({ content: "Нет прав.", ephemeral: true });
      }

      await interaction.deferReply({ ephemeral: true });

      const embed = new EmbedBuilder()
        .setColor(BRAND.color)
        .setAuthor({
          name: "DELAMORE × RAVEMORE",
          iconURL: BRAND.thumbnailUrl || interaction.guild.iconURL({ size: 128 }),
        })
        .setTitle("🛡️ Приём заявок открыт")
        .setDescription(
          "Мы рады видеть новых людей в нашем сообществе.\n\n" +
            "Перед подачей заявки убедитесь, что вы:\n" +
            "• Адекватны и коммуникабельны\n" +
            "• Готовы соблюдать правила\n" +
            "• Готовы расти и развиваться вместе с нами\n" +
            "• Не были во второсортных семьях ранее (Continental, Notorious и т.п.)\n\n" +
            "Нажмите кнопку ниже, чтобы подать заявку."
        )
        .setThumbnail(BRAND.thumbnailUrl)
        .setFooter({
          text: "Delamore x Ravemore • Recruitment",
          iconURL: interaction.guild.iconURL({ size: 64 }),
        })
        .setTimestamp(new Date());

      if (BRAND.imageUrl) embed.setImage(BRAND.imageUrl);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("apply_open_modal")
          .setLabel("Подать заявку")
          .setStyle(ButtonStyle.Primary)
          .setEmoji("📝")
      );

      await interaction.channel.send({ embeds: [embed], components: [row] });

      return interaction.editReply({ content: "Фирменное сообщение опубликовано." });
    }

    // =========================
    // /reglament — публикуем регламент (3 embeds)
    // =========================
    if (interaction.isChatInputCommand() && interaction.commandName === "reglament") {
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
        return interaction.reply({ content: "Нет прав.", ephemeral: true });
      }

      await interaction.deferReply({ ephemeral: true });

      const e1 = new EmbedBuilder()
        .setColor(BRAND.color)
        .setAuthor({
          name: "DELAMORE × RAVEMORE • ОФИЦИАЛЬНЫЙ ДОКУМЕНТ",
          iconURL: BRAND.thumbnailUrl || interaction.guild.iconURL({ size: 128 }),
        })
        .setTitle("🛡️ Регламент сообщества")
        .setDescription(
          [
            "*Порядок. Дисциплина. Влияние.*",
            "",
            "Delamore × Ravemore — структурированное сообщество с внутренней иерархией.",
            "Решения старшего состава обязательны к исполнению.",
          ].join("\n")
        )
        .addFields(
          {
            name: "I. Общие положения",
            value: [
              "1) Каждый участник представляет репутацию сообщества.",
              "2) Незнание регламента не освобождает от ответственности.",
              "3) Решения старшего состава обязательны к исполнению.",
              "4) Внутренние вопросы НЕ ВЫНОСЯТСЯ за пределы сообщества.",
            ].join("\n"),
            inline: false,
          },
          {
            name: "II. Дисциплина и поведение",
            value: [
              "• Свобода слова — обязательное требование.",
              "• Политические, расовые, религиозные и прочие шутки наказуемы лишь при жалобе от объекта шутки.",
              "• Спорные ситуации решаются через руководство.",
              "• Подрыв авторитета старшего состава — серьёзное нарушение.",
            ].join("\n"),
            inline: false,
          },
          {
            name: "III. Онлайн и активность",
            value: [
              "• Нахождение в голосовых каналах - рекомендуется для повышения.",
              "• Отсутсвие актива от участников Ravemore наказуемо исключением",
              "• Неактив без предупреждения может повлечь санкции.",
            ].join("\n"),
            inline: false,
          }
        )
        .setFooter({
          text: "Delamore x Ravemore • Регламент",
          iconURL: interaction.guild.iconURL({ size: 64 }),
        });

      const e2 = new EmbedBuilder()
        .setColor(BRAND.color)
        .setTitle("🏛️ Иерархия, рекрутинг, репутация")
        .addFields(
          {
            name: "IV. Иерархия и субординация",
            value: [
              "• В сообществе действует строгая иерархия.",
              "• Приказы старшего состава исполняются без публичного обсуждения.",
              "• Дисциплина и уважение к сообществу — основа порядка.",
            ].join("\n"),
            inline: false,
          },
          {
            name: "V. Рекрутинг и кандидаты",
            value: [
              "• Кандидат получает статус после подачи заявки.",
              "• Решение о приёме принимает руководство.",
              "• По усмотрению состава может быть назначен обзвон.",
              "• Повторная заявка — по решению рекрутёра.",
            ].join("\n"),
            inline: false,
          },
          {
            name: "VI. Репутация сообщества",
            value: [
              "• Запрещены действия, дискредитирующие членов сообщества.",
              "• Серьёзные нарушения рассматриваются индивидуально.",
            ].join("\n"),
            inline: false,
          }
        );

      const e3 = new EmbedBuilder()
        .setColor(BRAND.color)
        .setTitle("⚖️ Санкции")
        .addFields(
          {
            name: "VII. Санкции",
            value: [
              "• Предупреждение",
              "• Выговор",
              "• Понижение",
              "• Исключение",
              "• Роль <Позор>",
              "",
              "Решение принимает старший состав.",
            ].join("\n"),
            inline: false,
          }
        );

      if (BRAND.imageUrl) e1.setImage(BRAND.imageUrl);

      await interaction.channel.send({ embeds: [e1] });
      await interaction.channel.send({ embeds: [e2] });
      await interaction.channel.send({ embeds: [e3] });

      return interaction.editReply({ content: "Регламент опубликован." });
    }

    // =========================
    // Кнопка "Подать заявку" → модалка
    // =========================
    if (interaction.isButton() && interaction.customId === "apply_open_modal") {
      const modal = new ModalBuilder()
        .setCustomId("apply_modal")
        .setTitle(`Заявка: ${FAMILY_NAME}`);

      const nick = new TextInputBuilder()
        .setCustomId("app_nick")
        .setLabel("1) Ник")
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(64);

      const age = new TextInputBuilder()
        .setCustomId("app_age")
        .setLabel("2) Возраст")
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(3);

      const structures = new TextInputBuilder()
        .setCustomId("app_structures")
        .setLabel("3) Опыт в структурах")
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setPlaceholder("Опыт работы в структурах (кратко)")
        .setMaxLength(400);

      const fams = new TextInputBuilder()
        .setCustomId("app_fams")
        .setLabel("4) Ранее в фамках")
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setPlaceholder("В каких фамках были ранее")
        .setMaxLength(400);

      const aboutWhy = new TextInputBuilder()
        .setCustomId("app_about_why")
        .setLabel("5) О себе + почему к нам")
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setPlaceholder("Онлайн, хобби, работа/учеба + почему хотите к нам")
        .setMaxLength(1200);

      modal.addComponents(
        new ActionRowBuilder().addComponents(nick),
        new ActionRowBuilder().addComponents(age),
        new ActionRowBuilder().addComponents(structures),
        new ActionRowBuilder().addComponents(fams),
        new ActionRowBuilder().addComponents(aboutWhy)
      );

      return interaction.showModal(modal);
    }

    // =========================
    // Сабмит модалки → постим заявку
    // =========================
    if (interaction.isModalSubmit() && interaction.customId === "apply_modal") {
      await interaction.deferReply({ ephemeral: true });

      const appNick = interaction.fields.getTextInputValue("app_nick");
      const appAge = interaction.fields.getTextInputValue("app_age");
      const appStructures = interaction.fields.getTextInputValue("app_structures");
      const appFams = interaction.fields.getTextInputValue("app_fams");
      const appAboutWhy = interaction.fields.getTextInputValue("app_about_why");

      // роль "Кандидат"
      const guildMember = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
      if (guildMember && CFG.candidateRoleId) {
        await guildMember.roles.add(CFG.candidateRoleId).catch(() => null);
      }

      const embed = new EmbedBuilder()
        .setColor(BRAND.color)
        .setAuthor({
          name: `${BRAND.emoji} ${FAMILY_NAME} — Заявка`,
          iconURL: interaction.guild.iconURL({ size: 128 }) ?? undefined,
        })
        .setTitle("Новый кандидат")
        .setDescription(
          [
            `**Кандидат:** <@${interaction.user.id}>`,
            `**Статус:** \`Кандидат\``,
            `**Тег:** \`${BRAND.tag}\``,
          ].join("\n")
        )
        .addFields(
          { name: "1) Ник", value: safeShort(appNick, 256), inline: true },
          { name: "2) Возраст", value: safeShort(appAge, 32), inline: true },
          { name: " ", value: " ", inline: true },
          { name: "3) Опыт в структурах", value: safeShort(appStructures), inline: false },
          { name: "4) Ранее в фамках", value: safeShort(appFams), inline: false },
          { name: "5–6) О себе + почему к нам", value: safeShort(appAboutWhy), inline: false }
        )
        .setThumbnail(BRAND.thumbnailUrl || interaction.user.displayAvatarURL({ size: 256 }))
        .setFooter({
          text: `UserID:${interaction.user.id} • ${FAMILY_NAME}`, // важно для восстановления
          iconURL: interaction.guild.iconURL({ size: 64 }) ?? undefined,
        })
        .setTimestamp(new Date());

      if (BRAND.imageUrl) embed.setImage(BRAND.imageUrl);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("app_accept").setLabel("Одобрить").setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId("app_reject").setLabel("Отклонить").setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId("app_call").setLabel("Назначить обзвон").setStyle(ButtonStyle.Primary)
      );

      const appsChannel = await client.channels.fetch(CFG.appsChannelId);
      const msg = await appsChannel.send({ embeds: [embed], components: [row] });

      applicationAuthorByMessageId.set(msg.id, interaction.user.id);

      // авто-тред
      try {
        const threadName = `Заявка: ${appNick} (${interaction.user.username})`.slice(0, 100);
        const thread = await msg.startThread({
          name: threadName,
          autoArchiveDuration: 1440,
          reason: "Обсуждение заявки кандидата",
        });

        await thread.send(
          `🧵 Тред для обсуждения заявки.\n` +
            `Кандидат: <@${interaction.user.id}>\n` +
            `Рекрутёры/Состав: <@&${CFG.reviewerRoleId}>`
        );
      } catch (e) {
        console.error("Не удалось создать тред:", e);
      }

      await interaction.editReply({
        content: "✅ Заявка отправлена на рассмотрение. Ожидай ответа в личных сообщениях.",
      });
      return;
    }

    // =========================
    // Кнопки модерации
    // =========================
    if (interaction.isButton() && ["app_accept", "app_reject", "app_call"].includes(interaction.customId)) {
      if (!isReviewer(interaction.member)) {
        return interaction.reply({ content: "Нет прав.", ephemeral: true });
      }

      await interaction.deferUpdate();

      // автор
      let authorId = applicationAuthorByMessageId.get(interaction.message.id);
      if (!authorId) {
        const footer = interaction.message.embeds?.[0]?.footer?.text || "";
        const m = footer.match(/UserID:(\d+)/);
        if (m) authorId = m[1];
      }

      const logChannel = await client.channels.fetch(CFG.logChannelId);

      if (!authorId) {
        await interaction.followUp({ content: "Не удалось определить автора заявки.", ephemeral: true });
        await logChannel.send(`⚠️ Не найден автор заявки (messageId: ${interaction.message.id}).`);
        return;
      }

      const guild = interaction.guild;

      if (interaction.customId === "app_call") {
        await client.users.fetch(authorId).then((u) => u.send(CALL_DM_TEXT)).catch(() => null);
        await logChannel.send(`📞 Назначен обзвон: <@${authorId}> | Модератор: <@${interaction.user.id}>`);
        await interaction.followUp({
          content: "Сообщение об обзвоне отправлено кандидату (если ЛС открыты).",
          ephemeral: true,
        });
        return;
      }

      if (interaction.customId === "app_accept") {
        const member = await guild.members.fetch(authorId).catch(() => null);
        if (member) {
          if (CFG.candidateRoleId) await member.roles.remove(CFG.candidateRoleId).catch(() => null);
          if (CFG.familyRoleId) await member.roles.add(CFG.familyRoleId).catch(() => null);
        }

        await client.users
          .fetch(authorId)
          .then((u) => u.send(`✅ Ваша заявка в **${FAMILY_NAME}** одобрена! Добро пожаловать.`))
          .catch(() => null);

        await interaction.message.edit({ components: [] }).catch(() => null);
        await logChannel.send(`✅ Заявка одобрена: <@${authorId}> | Модератор: <@${interaction.user.id}>`);
        await interaction.followUp({ content: "Одобрено.", ephemeral: true });
        return;
      }

      if (interaction.customId === "app_reject") {
        const member = await guild.members.fetch(authorId).catch(() => null);
        if (member && CFG.candidateRoleId) {
          await member.roles.remove(CFG.candidateRoleId).catch(() => null);
        }

        await client.users
          .fetch(authorId)
          .then((u) => u.send(`❌ Ваша заявка в **${FAMILY_NAME}** отклонена. Спасибо за интерес!`))
          .catch(() => null);

        await interaction.message.edit({ components: [] }).catch(() => null);
        await logChannel.send(`❌ Заявка отклонена: <@${authorId}> | Модератор: <@${interaction.user.id}>`);
        await interaction.followUp({ content: "Отклонено.", ephemeral: true });
        return;
      }
    }
  } catch (err) {
    console.error(err);
    if (interaction.isRepliable()) {
      interaction.reply({ content: "Ошибка. Проверь консоль.", ephemeral: true }).catch(() => {});
    }
  }
});

client.login(CFG.token);
