import React from 'react';
import { Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import ExercisesScreen from '../screens/ExercisesScreen';
import WorkoutScreen from '../screens/WorkoutScreen';
import CaloriesScreen from '../screens/CaloriesScreen';
import ChatbotScreen from '../screens/ChatbotScreen';

export type ExercisesStackParams = { ExerciseList: undefined; Workout: { exerciseId: string } };
const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator<ExercisesStackParams>();

function ExercisesStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="ExerciseList" component={ExercisesScreen} options={{ title: 'Exercises' }} />
      <Stack.Screen name="Workout" component={WorkoutScreen} options={{ headerShown: false }} />
    </Stack.Navigator>
  );
}

const icon = (e: string) => () => <Text style={{ fontSize: 20 }}>{e}</Text>;

export default function RootNavigator() {
  return (
    <NavigationContainer>
      <Tab.Navigator screenOptions={{ headerShown: false }}>
        <Tab.Screen name="Exercises" component={ExercisesStack} options={{ tabBarIcon: icon('🏋️') }} />
        <Tab.Screen name="Calories" component={CaloriesScreen} options={{ tabBarIcon: icon('🔥'), headerShown: true }} />
        <Tab.Screen name="Chatbot" component={ChatbotScreen} options={{ tabBarIcon: icon('💬'), headerShown: true }} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
