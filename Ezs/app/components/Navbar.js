// app/components/Navbar.js
import React from 'react';
import { View, Text } from 'react-native';

export default function Navbar({ title }) {
  return (
    <View style={{height:56,justifyContent:'center',alignItems:'center',borderBottomWidth:1,borderColor:'#ddd'}}>
      <Text style={{fontSize:18,fontWeight:'bold'}}>{title}</Text>
    </View>
  );
}
