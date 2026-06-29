import { useState, useEffect } from "react";
import { View, Text, StyleSheet } from "react-native";
import { Accelerometer } from "expo-sensors";

export default function App() {
  const [leitura, setLeitura] = useState({
    x: 0,
    y: 0,
    z: 0,
  });

  useEffect(() => {
    Accelerometer.setUpdateInterval(100);

    const inscricao = Accelerometer.addListener(setLeitura);

    return () => inscricao.remove();
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>Sensor Ativo</Text>

      <Text style={styles.eixoX}>
        Eixo X: {leitura.x.toFixed(2)}
      </Text>

      <Text style={styles.eixoY}>
        Eixo Y: {leitura.y.toFixed(2)}
      </Text>

      <Text style={styles.eixoZ}>
        Eixo Z: {leitura.z.toFixed(2)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  titulo: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 20,
  },

  eixoX: {
    fontSize: 20,
    color: "#00F0FF",
  },

  eixoY: {
    fontSize: 20,
    color: "#FF003C",
  },

  eixoZ: {
    fontSize: 20,
    color: "#FFF000",
  },
});