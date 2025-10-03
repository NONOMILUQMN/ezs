// app/screens/SplashScreen.js
import React, { useEffect } from 'react';
import { View, Text } from 'react-native';
import { getUserSession } from '../utils/auth';

export default function SplashScreen({ navigation }) {
  useEffect(() => {
    (async () => {
      const s = await getUserSession();
      setTimeout(() => {
        if (s) navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
        else navigation.replace('Login');
      }, 700);
    })();
  }, []);

  return (
    <View style={{flex:1,justifyContent:'center',alignItems:'center'}}>
      <Text style={{fontSize:24,fontWeight:'bold'}}>EzStorage</Text>
    </View>
  );
}
