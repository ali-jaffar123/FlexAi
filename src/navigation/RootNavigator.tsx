import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import ExercisesScreen from '../screens/ExercisesScreen';
import WorkoutScreen from '../screens/WorkoutScreen';
import CaloriesScreen from '../screens/CaloriesScreen';
import ChatbotScreen from '../screens/ChatbotScreen';
import { colors } from '../theme';
import { ChatIcon, DumbbellIcon, FlameIcon } from '../ui/Icons';

export type ExercisesStackParams = { ExerciseList: undefined; Workout: { exerciseId: string } };
const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator<ExercisesStackParams>();

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.surface, border: colors.border, primary: colors.primary, text: colors.text },
};

function ExercisesStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
      <Stack.Screen name="ExerciseList" component={ExercisesScreen} />
      <Stack.Screen name="Workout" component={WorkoutScreen} />
    </Stack.Navigator>
  );
}

const tabIcon = (Icon: typeof DumbbellIcon) => ({ color }: { color: string }) => <Icon size={24} color={color} />;
const tabLabel = (label: string) => ({ color }: { color: string }) => <Text style={[s.label, { color }]}>{label}</Text>;

export default function RootNavigator() {
  return (
    <NavigationContainer theme={theme}>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.faint,
          tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, height: 66, paddingTop: 6, paddingBottom: 8 },
        }}>
        <Tab.Screen name="Exercises" component={ExercisesStack} options={{ tabBarIcon: tabIcon(DumbbellIcon), tabBarLabel: tabLabel('Train') }} />
        <Tab.Screen name="Calories" component={CaloriesScreen} options={{ tabBarIcon: tabIcon(FlameIcon), tabBarLabel: tabLabel('Progress') }} />
        <Tab.Screen name="Chatbot" component={ChatbotScreen} options={{ tabBarIcon: tabIcon(ChatIcon), tabBarLabel: tabLabel('Coach') }} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

const s = StyleSheet.create({ label: { fontSize: 11, fontWeight: '700' } });
