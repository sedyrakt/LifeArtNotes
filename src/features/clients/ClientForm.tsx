
import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppButton } from '../../components/AppButton';
import { clientsService } from './clients.service';
import type { Client, ClientInput } from '../../types';

type Props = {
  client?: Client | null;
  onSaved: () => void;
  onCancel?: () => void;
};

export default function ClientForm({
  client,
  onSaved,
  onCancel,
}: Props) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [information, setInformation] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [address, setAddress] = useState('');
  const [observation, setObservation] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!client) return;

    setName(client.name ?? '');
    setPhone(client.phone ?? '');
    setEmail(client.email ?? '');
    setInformation(client.information ?? '');
    setRecommendations(client.recommendations ?? '');
    setAddress(client.address ?? '');
    setObservation(client.observation ?? '');
  }, [client]);

  async function handleSave() {
    const input: ClientInput = {
      name,
      phone,
      email,
      information,
      recommendations,
      address,
      observation,
    };

    try {
      setSaving(true);

      if (client) {
        await clientsService.update(client.id, input);
      } else {
        await clientsService.create(input);
      }

      Alert.alert('Succès', 'Voatahiry ny client.');
      onSaved();
    } catch (error) {
      Alert.alert(
        'Erreur',
        error instanceof Error ? error.message : 'Nisy olana.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>
        {client ? 'Modifier le client' : 'Nouveau client'}
      </Text>

      <Field label="Nom complet *" value={name} onChangeText={setName} />
      <Field label="Téléphone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
      <Field label="Adresse" value={address} onChangeText={setAddress} />
      <Field label="Informations" value={information} onChangeText={setInformation} multiline />
      <Field label="Recommandations" value={recommendations} onChangeText={setRecommendations} multiline />
      <Field label="Observations" value={observation} onChangeText={setObservation} multiline />

      <AppButton
        title={saving ? 'Enregistrement...' : 'Enregistrer'}
        onPress={handleSave}
        disabled={saving}
      />

      {onCancel && (
        <AppButton title="Annuler" onPress={onCancel} />
      )}
    </ScrollView>
  );
}

function Field(props: any) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>
      <TextInput
        {...props}
        style={[styles.input, props.multiline && styles.multiline]}
        placeholder={props.label}
        placeholderTextColor="#999"
        multiline={props.multiline}
        textAlignVertical={props.multiline ? 'top' : 'center'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 8, color: '#222' },
  field: { gap: 6 },
  label: { fontWeight: '600', color: '#333' },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: '#FFF',
    color: '#222',
  },
  multiline: { minHeight: 90, paddingTop: 12 },
});
