// ================== IMPORTS ==================
import { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Vibration,
  FlatList,
} from "react-native";

import DateTimePicker from "@react-native-community/datetimepicker";

import AsyncStorage from "@react-native-async-storage/async-storage";

export default function App() {
  // ================== USE STATES ==================

  // Diz se o alarme está tocando (true) ou não (false)
  const [ligado, setLigado] = useState(false);

  // Guarda o horário que o usuário escolheu no picker
  const [hora, setHora] = useState(new Date());

  // Controla se o seletor de horário (DateTimePicker) aparece na tela
  const [mostrarPicker, setMostrarPicker] = useState(false);

  // Lista de todos os alarmes cadastrados
  const [alarmes, setAlarmes] = useState([]);

  // Dias da semana marcados enquanto o usuário está criando um novo alarme
  const [diasSelecionados, setDiasSelecionados] = useState([]);

  // Guarda um identificador único do último alarme que já tocou.
  // Isso evita disparos duplicados no mesmo ciclo.
  const [ultimoAlarme, setUltimoAlarme] = useState("");

  const timeoutAlarmeRef = useRef(null);
  const intervaloVibracaoRef = useRef(null);

  // ================== CONSTANTES ==================

  const diasSemana = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

  // ================== USE EFFECTS ==================

  // Roda 1 vez, quando o app abre: busca os alarmes salvos no celular
  useEffect(() => {
    carregarAlarmes();
  }, []);

  useEffect(() => {
    return () => {
      if (timeoutAlarmeRef.current) {
        clearTimeout(timeoutAlarmeRef.current);
      }

      if (intervaloVibracaoRef.current) {
        clearInterval(intervaloVibracaoRef.current);
      }

      Vibration.cancel();
    };
  }, []);

  // Roda um "relógio" que verifica os alarmes a cada 1 segundo.
  // Sempre que "alarmes", "ligado" ou "ultimoAlarme" mudam, o intervalo
  // é recriado, pra função verificarAlarmes() usar os valores mais atuais.
  useEffect(() => {
    const intervalo = setInterval(() => {
      verificarAlarmes();
    }, 1000);

    // Limpa o intervalo quando o componente for desmontado ou reiniciado
    return () => clearInterval(intervalo);
  }, [alarmes, ligado, ultimoAlarme]);

  // ================== FUNÇÕES ==================

  // Transforma um objeto Date em texto "HH:mm" (ex: "07:30", "18:45")
  // Usa getHours()/getMinutes() + padStart() em vez de toLocaleTimeString(),
  // porque toLocaleTimeString() pode mudar de formato dependendo do idioma
  // do celular (ex: "7:30 AM"), o que quebraria a comparação de horários.
  function formatarHora(data) {
    const horas = String(data.getHours()).padStart(2, "0");
    const minutos = String(data.getMinutes()).padStart(2, "0");
    return `${horas}:${minutos}`;
  }

  function pararVibracao() {
    if (intervaloVibracaoRef.current) {
      clearInterval(intervaloVibracaoRef.current);
      intervaloVibracaoRef.current = null;
    }

    Vibration.cancel();
  }

  function iniciarVibracao() {
    pararVibracao();

    Vibration.vibrate([300, 700, 300]);

    intervaloVibracaoRef.current = setInterval(() => {
      Vibration.vibrate([300, 700, 300]);
    }, 1000);
  }

  // Desliga o alarme: para a vibração e libera a "trava" (ultimoAlarme)
  // para que esse mesmo alarme possa tocar de novo em outro dia/horário
  function desligarAlarme() {
    if (timeoutAlarmeRef.current) {
      clearTimeout(timeoutAlarmeRef.current);
      timeoutAlarmeRef.current = null;
    }

    pararVibracao();
    setLigado(false);
    setUltimoAlarme("");
  }

  // Marca ou desmarca um dia da semana ao criar um novo alarme
  function selecionarDia(dia) {
    if (diasSelecionados.includes(dia)) {
      setDiasSelecionados(diasSelecionados.filter((item) => item !== dia));
    } else {
      setDiasSelecionados([...diasSelecionados, dia]);
    }
  }

  // Cria um novo alarme e salva na lista
  function adicionarAlarme() {
    const novo = {
      id: Date.now().toString(),
      // Usa o mesmo formato HH:mm da verificação, pra garantir que
      // o alarme salvo sempre bata certinho com o horário do relógio
      horario: formatarHora(hora),
      dias: diasSelecionados,
    };

    const novaLista = [...alarmes, novo];

    setAlarmes(novaLista);
    salvarAlarmes(novaLista);
    setDiasSelecionados([]);
  }

  // Remove um alarme da lista pelo id
  function removerAlarme(id) {
    const novaLista = alarmes.filter((item) => item.id !== id);
    setAlarmes(novaLista);
    salvarAlarmes(novaLista);
  }

  // Salva a lista de alarmes no armazenamento do celular (AsyncStorage)
  async function salvarAlarmes(lista) {
    try {
      await AsyncStorage.setItem("alarmes", JSON.stringify(lista));
    } catch (erro) {
      console.log("Erro ao salvar.");
    }
  }

  // Carrega a lista de alarmes salva no celular, quando o app abre
  async function carregarAlarmes() {
    try {
      const dados = await AsyncStorage.getItem("alarmes");

      if (dados != null) {
        setAlarmes(JSON.parse(dados));
      }
    } catch (erro) {
      console.log("Erro ao carregar.");
    }
  }

  // Verifica, a cada segundo, se algum alarme deve disparar agora
  function verificarAlarmes() {
    const agora = new Date();

    // getDay() retorna 0 para Domingo, 1 para Segunda, etc.
    // Esse array serve pra traduzir esse número no nome do dia.
    const dias = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
    const hoje = dias[agora.getDay()];
    const horaAtual = formatarHora(agora);
    const cicloAtual = `${agora.getFullYear()}-${agora.getMonth() + 1}-${agora.getDate()}-${horaAtual}`;

    alarmes.forEach((alarme) => {
      if (!Array.isArray(alarme.dias) || alarme.dias.length === 0) {
        return;
      }

      const [horas, minutos] = alarme.horario.split(":").map(Number);
      const alvo = new Date(agora);
      alvo.setHours(horas, minutos, 0, 0);

      const diferencaMs = agora.getTime() - alvo.getTime();
      const janelaToleranciaMs = 2000;
      const horarioBate = diferencaMs >= 0 && diferencaMs < janelaToleranciaMs;
      const diaBate = alarme.dias.includes(hoje);
      const chave = `${alarme.id}:${cicloAtual}`;
      const aindaNaoTocouNesseCiclo = ultimoAlarme !== chave;

      if (horarioBate && diaBate && aindaNaoTocouNesseCiclo) {
        setUltimoAlarme(chave);
        setLigado(true);
        iniciarVibracao();

        if (timeoutAlarmeRef.current) {
          clearTimeout(timeoutAlarmeRef.current);
        }

        timeoutAlarmeRef.current = setTimeout(() => {
          desligarAlarme();
        }, 15000);
      }
    });
  }

  // ================== RETURN ==================

  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>🔔 ALARME</Text>

      <Text style={styles.status}>Status:</Text>

      {/* Quando o alarme está tocando, tocar aqui desliga ele */}
      <Pressable onPress={ligado ? desligarAlarme : null}>
        <Text style={[styles.estado, ligado && styles.estadoTocando]}>
          {ligado ? "Tocando (toque para desligar)" : "Desligado"}
        </Text>
      </Pressable>

      <Text style={styles.horario}>Horário escolhido</Text>

      <Text style={styles.hora}>
        {hora.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })}
      </Text>

      <Pressable style={styles.botao} onPress={() => setMostrarPicker(true)}>
        <Text style={styles.textoBotao}>Escolher Horário</Text>
      </Pressable>

      <Text style={styles.listaTitulo}>Dias da Semana</Text>

      <View style={styles.diasContainer}>
        {diasSemana.map((dia) => (
          <Pressable
            key={dia}
            style={[
              styles.dia,
              diasSelecionados.includes(dia) && styles.diaSelecionado,
            ]}
            onPress={() => selecionarDia(dia)}
          >
            <Text style={styles.textoDia}>{dia}</Text>
          </Pressable>
        ))}
      </View>

      {mostrarPicker && (
        <DateTimePicker
          value={hora}
          mode="time"
          is24Hour={true}
          display="default"
          onChange={(event, data) => {
            setMostrarPicker(false);

            if (data) {
              setHora(data);
            }
          }}
        />
      )}

      <Pressable style={styles.botaoAdicionar} onPress={adicionarAlarme}>
        <Text style={styles.textoBotao}>Adicionar Alarme</Text>
      </Pressable>

      <Text style={styles.listaTitulo}>Alarmes</Text>

      <FlatList
        data={alarmes}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <Text style={styles.vazio}>Nenhum alarme cadastrado</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.item}>
            <Text style={styles.itemTexto}>{item.horario}</Text>

            <Text style={styles.itemDias}>{item.dias.join(" • ")}</Text>

            <Pressable
              style={styles.botaoExcluir}
              onPress={() => removerAlarme(item.id)}
            >
              <Text style={styles.textoBotao}>Excluir</Text>
            </Pressable>
          </View>
        )}
      />
    </View>
  );
}

// ================== STYLESHEET ==================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#202020",
    alignItems: "center",
    paddingTop: 60,
  },

  titulo: {
    fontSize: 32,
    color: "#FFF",
    fontWeight: "bold",
    marginBottom: 20,
  },

  status: {
    color: "#FFF",
    fontSize: 20,
  },

  estado: {
    color: "#00FF88",
    fontSize: 25,
    marginBottom: 25,
  },

  estadoTocando: {
    color: "#FF3B30",
  },

  horario: {
    color: "#FFF",
    fontSize: 18,
  },

  hora: {
    color: "#FFD700",
    fontSize: 30,
    marginBottom: 20,
  },

  botao: {
    backgroundColor: "#007BFF",
    width: 220,
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
  },

  botaoAdicionar: {
    backgroundColor: "#6F42C1",
    width: 220,
    padding: 15,
    borderRadius: 10,
    marginBottom: 25,
  },

  textoBotao: {
    color: "#FFF",
    textAlign: "center",
    fontWeight: "bold",
    fontSize: 17,
  },

  listaTitulo: {
    color: "#FFF",
    fontSize: 22,
    marginBottom: 10,
  },

  item: {
    backgroundColor: "#333",
    width: 220,
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
  },

  itemTexto: {
    color: "#FFF",
    fontSize: 20,
    textAlign: "center",
  },

  diasContainer: {
    width: "95%",
    flexDirection: "row",
    justifyContent: "space-evenly",
    marginBottom: 25,
    flexWrap: "wrap",
  },

  dia: {
    backgroundColor: "#444",
    padding: 10,
    borderRadius: 8,
    margin: 4,
    width: 55,
    alignItems: "center",
  },

  diaSelecionado: {
    backgroundColor: "#28A745",
  },

  textoDia: {
    color: "#FFF",
    fontWeight: "bold",
  },

  itemDias: {
    color: "#FFD700",
    textAlign: "center",
    marginTop: 8,
    marginBottom: 10,
  },

  botaoExcluir: {
    backgroundColor: "#C82333",
    padding: 10,
    borderRadius: 8,
  },

  vazio: {
    color: "#999",
    fontSize: 18,
    marginTop: 20,
    textAlign: "center",
  },
});